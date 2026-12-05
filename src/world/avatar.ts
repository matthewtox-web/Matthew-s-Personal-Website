import { MAP_W, MAP_H, BUILDINGS, START, TILE as T, tileAt, inMap } from './map';
import { avatar as drawAvatar, poof, type Facing } from './draw';
import type { Landmark } from '../types';

type Pt = { x: number; y: number };
const idx = (x: number, y: number) => y * MAP_W + x;
const DIRS: Record<Facing, Pt> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** Which tiles are walkable, and which tiles open a landmark. */
export class Grid {
  solid = new Uint8Array(MAP_W * MAP_H);
  /** Stepping onto these tiles enters the landmark (doors, flag, helicopter). */
  doors = new Map<number, Landmark>();
  /** Walking into these solid tiles reads the landmark (signs). */
  bumps = new Map<number, Landmark>();

  constructor(landmarks: Landmark[]) {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if ('MT~yWLCRurl'.includes(tileAt(x, y))) this.solid[idx(x, y)] = 1;
      }
    }
    for (const lm of landmarks) {
      const b = BUILDINGS[lm.building];
      const door = this.doorOf(lm);
      if (lm.building === 'signpost') {
        this.solid[idx(lm.x, lm.y)] = 1;
        this.bumps.set(idx(lm.x, lm.y), lm);
        continue;
      }
      if (!b.open) {
        for (let y = lm.y; y < lm.y + b.h; y++) {
          for (let x = lm.x; x < lm.x + b.w; x++) if (inMap(x, y)) this.solid[idx(x, y)] = 1;
        }
      }
      this.solid[idx(door.x, door.y)] = 0;
      this.doors.set(idx(door.x, door.y), lm);
      if (lm.sign) {
        this.solid[idx(lm.sign.x, lm.sign.y)] = 1;
        this.bumps.set(idx(lm.sign.x, lm.sign.y), lm);
      }
    }
  }

  doorOf(lm: Landmark): Pt {
    const d = BUILDINGS[lm.building].door;
    return { x: lm.x + d.x, y: lm.y + d.y };
  }

  /** The walkable tile just outside a landmark's door (or beside a signpost). */
  outsideOf(lm: Landmark): Pt {
    const d = lm.building === 'signpost' ? { x: lm.x, y: lm.y } : this.doorOf(lm);
    for (const dir of [DIRS.down, DIRS.left, DIRS.right, DIRS.up]) {
      if (this.walkable(d.x + dir.x, d.y + dir.y)) return { x: d.x + dir.x, y: d.y + dir.y };
    }
    return d;
  }

  walkable(x: number, y: number) {
    return inMap(x, y) && !this.solid[idx(x, y)];
  }

  /**
   * Shortest path from `from` to `to`. If `to` can't be reached, heads for the
   * reachable tile closest to it. Returns the steps, excluding `from`.
   */
  path(from: Pt, to: Pt): Pt[] {
    const prev = new Int32Array(MAP_W * MAP_H).fill(-2);
    const start = idx(from.x, from.y);
    prev[start] = -1;
    const queue = [start];
    let best = start;
    let bestD = Infinity;
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      const cx = cur % MAP_W;
      const cy = (cur / MAP_W) | 0;
      const d = Math.abs(cx - to.x) + Math.abs(cy - to.y);
      if (d < bestD) {
        bestD = d;
        best = cur;
        if (d === 0) break;
      }
      for (const dir of Object.values(DIRS)) {
        const nx = cx + dir.x;
        const ny = cy + dir.y;
        if (!this.walkable(nx, ny)) continue;
        const ni = idx(nx, ny);
        if (prev[ni] !== -2) continue;
        prev[ni] = cur;
        queue.push(ni);
      }
    }
    const steps: Pt[] = [];
    for (let i = best; i !== start; i = prev[i]) steps.unshift({ x: i % MAP_W, y: (i / MAP_W) | 0 });
    return steps;
  }
}

const WALK_SPEED = 6; // tiles per second

export class Avatar {
  tile: Pt = { ...START };
  facing: Facing = 'up';
  paused = false;
  /** Called when the avatar walks through a door or bumps a sign. */
  onEnter: (lm: Landmark) => void = () => {};
  /** Called the first time the avatar moves. */
  onFirstMove: () => void = () => {};

  private from: Pt = { ...START };
  private progress = 1; // 0..1 between `from` and `tile`
  private speed = WALK_SPEED;
  private route: Pt[] = [];
  private then: Landmark | null = null;
  private held: Facing[] = [];
  private walked = 0; // tiles walked, drives the walk cycle
  private moved = false;
  private spawnT = 1; // 0..1 while the spawn puff plays

  constructor(private grid: Grid) {}

  get moving() {
    return this.progress < 1;
  }

  press(dir: Facing) {
    this.route = [];
    this.then = null;
    if (!this.held.includes(dir)) this.held.push(dir);
  }
  release(dir: Facing) {
    this.held = this.held.filter((d) => d !== dir);
  }
  releaseAll() {
    this.held = [];
  }

  /** Walk to a tile; optionally open a landmark on arrival. */
  goTo(target: Pt, then: Landmark | null = null) {
    this.route = this.grid.path(this.tile, target);
    this.then = then;
    // Long trips walk faster so nobody waits more than ~1.5s.
    this.speed = Math.max(WALK_SPEED, this.route.length / 1.5);
    if (!this.route.length && then) this.finish();
  }

  /** Appear at a tile with a puff of dust (used when leaving a building). */
  spawn(at: Pt, facing: Facing = 'down') {
    this.tile = { ...at };
    this.from = { ...at };
    this.facing = facing;
    this.progress = 1;
    this.route = [];
    this.then = null;
    this.spawnT = 0;
    this.releaseAll();
  }

  update(dt: number) {
    if (this.paused) return;
    this.spawnT = Math.min(1, this.spawnT + dt * 2.5);
    if (this.moving) {
      const before = this.progress;
      this.progress = Math.min(1, this.progress + dt * this.speed);
      this.walked += this.progress - before;
      if (!this.moving) this.arrive();
      return;
    }
    const next = this.route.shift();
    if (next) {
      this.step(next);
      return;
    }
    const dir = this.held[this.held.length - 1];
    if (!dir) return;
    this.speed = WALK_SPEED;
    this.facing = dir;
    const t = { x: this.tile.x + DIRS[dir].x, y: this.tile.y + DIRS[dir].y };
    const sign = inMap(t.x, t.y) ? this.grid.bumps.get(idx(t.x, t.y)) : undefined;
    if (sign) {
      this.releaseAll();
      this.onEnter(sign);
    } else if (this.grid.walkable(t.x, t.y)) {
      this.step(t);
    }
  }

  /** Current position in tiles, including the in-between of a step. */
  get pos(): Pt {
    return {
      x: this.from.x + (this.tile.x - this.from.x) * this.progress,
      y: this.from.y + (this.tile.y - this.from.y) * this.progress,
    };
  }

  draw(c: CanvasRenderingContext2D) {
    const { x, y } = this.pos;
    const px = Math.round(x * T);
    const py = Math.round(y * T);
    // Keep the cycle going between tiles while a key is held or a route continues.
    const walking = this.moving || this.route.length > 0 || this.held.length > 0;
    const phase = walking ? Math.floor(this.walked * 2.5) % 4 : -1;
    if (this.spawnT < 1) {
      poof(c, px, py, this.spawnT);
      if (this.spawnT < 0.3) return; // character appears as the dust clears
    }
    drawAvatar(c, px, py, this.facing, phase);
  }

  private step(t: Pt) {
    const dx = t.x - this.tile.x;
    const dy = t.y - this.tile.y;
    this.facing = dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down';
    this.from = { ...this.tile };
    this.tile = t;
    this.progress = 0;
    if (!this.moved) {
      this.moved = true;
      this.onFirstMove();
    }
  }

  private arrive() {
    const door = this.grid.doors.get(idx(this.tile.x, this.tile.y));
    // Only enter at the end of a trip, so routes can cross the open green/helipad.
    if (door && !this.route.length) {
      this.then = null;
      this.releaseAll();
      this.onEnter(door);
      return;
    }
    if (!this.route.length && this.then) this.finish();
  }

  private finish() {
    const lm = this.then!;
    this.then = null;
    this.onEnter(lm);
  }
}
