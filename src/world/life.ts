/**
 * Ambient life, drawn every frame on top of the static world: swaying trees,
 * flowing water and surf, animated building details, and the animals.
 */
import { TILE as T, MAP_W, MAP_H, tileAt } from './map';
import { tree, palm, animateBuilding, lampGlow, rect, isWater } from './draw';
import { P } from './palette';
import { hash } from './noise';
import type { View } from './renderer';
import type { Grid } from './avatar';
import type { Landmark } from '../types';

type Ctx = CanvasRenderingContext2D;
type Pt = { x: number; y: number };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const px = (c: Ctx, col: string, x: number, y: number) => rect(c, col, Math.round(x), Math.round(y), 1, 1);

/* ---------- Animals ---------- */

interface Bird { x: number; y: number; vx: number; phase: number }
interface Duck { x: number; y: number; min: number; max: number; dir: number; speed: number }
interface Hopper { tile: Pt; from: Pt; p: number; wait: number; facing: number }
interface Fly { home: Pt; x: number; y: number; t: number; col: string }
interface Jump { x: number; y: number; t: number }

export class Life {
  private view: View | null = null;
  private swayers: { x: number; y: number; kind: string }[] = [];
  private atlas = document.createElement('canvas');
  private water: Pt[] = [];
  private shore: Pt[] = [];
  private falls: Pt[] = [];
  private lamps: Pt[] = [];

  private birds: Bird[] = [];
  private nextFlock = 3;
  private ducks: Duck[] = [
    { x: 26 * T, y: 3 * T, min: 1.2 * T, max: 5.5 * T, dir: 1, speed: 5 },
    { x: 26 * T, y: 10 * T, min: 8.5 * T, max: 12 * T, dir: -1, speed: 4 },
  ];
  private rabbits: Hopper[] = [
    { tile: { x: 4, y: 9 }, from: { x: 4, y: 9 }, p: 1, wait: 1, facing: 1 },
    { tile: { x: 23, y: 14 }, from: { x: 23, y: 14 }, p: 1, wait: 2.5, facing: -1 },
  ];
  private crab = { x: 6 * T, target: 6 * T, wait: 1 };
  private lizard = { y: 8 * T, target: 8 * T, wait: 2 };
  private boat = { x: -2 * T };
  private gullFlap = 0;
  private flies: Fly[] = [];
  private jump: Jump | null = null;
  private nextJump = 3;

  constructor(
    private landmarks: Landmark[],
    private grid: Grid,
    private avatarTile: () => Pt,
  ) {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (tileAt(x, y) === ',' && this.flies.length < 4 && hash(x, y, 300) < 0.8) {
          this.flies.push({ home: { x: x * T + 8, y: y * T + 6 }, x: 0, y: 0, t: rnd(0, 10), col: [P.yellow, P.pink, P.white][this.flies.length % 3] });
        }
      }
    }
  }

  /** Collect what can move in this view and pre-render tree sway frames. */
  setView(v: View) {
    this.view = v;
    this.swayers = [];
    this.water = [];
    this.shore = [];
    this.falls = [];
    this.lamps = [];
    for (let y = v.y0; y < v.y0 + v.rows; y++) {
      for (let x = v.x0; x < v.x0 + v.cols; x++) {
        const ch = tileAt(x, y);
        if (ch === 'T' || ch === 'L') this.swayers.push({ x, y, kind: ch });
        else if (ch === '~' && y < 0) this.falls.push({ x, y });
        else if (ch === '~' || ch === 'W') this.water.push({ x, y });
        else if (ch === 'l') this.lamps.push({ x, y });
        if (ch === 'W' && !isWater(tileAt(x, y - 1))) this.shore.push({ x, y });
      }
    }
    // Two frames per tree (leaning left / right), 64 tiles per atlas row.
    const n = this.swayers.length * 2;
    this.atlas.width = Math.min(n, 64) * T || T;
    this.atlas.height = Math.ceil(n / 64) * T || T;
    const a = this.atlas.getContext('2d')!;
    this.swayers.forEach((s, i) => {
      [-1, 1].forEach((sway, k) => {
        const cell = i * 2 + k;
        const ax = (cell % 64) * T;
        const ay = Math.floor(cell / 64) * T;
        if (s.kind === 'T') tree(a, ax, ay, s.x, s.y, sway);
        else palm(a, ax, ay, s.x, s.y, sway);
      });
    });
  }

  update(dt: number) {
    if (!this.view) return;
    const v = this.view;

    // Birds: a small flock crosses every so often.
    this.nextFlock -= dt;
    if (this.nextFlock <= 0) {
      this.nextFlock = rnd(9, 16);
      const y = rnd(v.y0 + 2, v.y0 + v.rows - 4) * T;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const startX = dir > 0 ? v.x0 * T - 20 : (v.x0 + v.cols) * T + 20;
      for (let i = 0; i < 3; i++) {
        this.birds.push({ x: startX - dir * i * 12, y: y + (i % 2) * 8 - i * 3, vx: dir * rnd(38, 44), phase: rnd(0, 6) });
      }
    }
    for (const b of this.birds) {
      b.x += b.vx * dt;
      b.phase += dt * 9;
    }
    this.birds = this.birds.filter((b) => b.x > v.x0 * T - 60 && b.x < (v.x0 + v.cols) * T + 60);

    // Ducks paddle up and down their stretch of river.
    for (const d of this.ducks) {
      d.y += d.dir * d.speed * dt;
      if (d.y < d.min || d.y > d.max) d.dir *= -1;
    }

    // Rabbits hop between grass tiles, keeping clear of the avatar.
    for (const r of this.rabbits) {
      if (r.p < 1) {
        r.p = Math.min(1, r.p + dt * 4);
        continue;
      }
      r.wait -= dt;
      if (r.wait > 0) continue;
      r.wait = rnd(0.6, 2.8);
      const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
      const d = dirs[Math.floor(Math.random() * 4)];
      const n = { x: r.tile.x + d.x, y: r.tile.y + d.y };
      const av = this.avatarTile();
      if (this.grid.walkable(n.x, n.y) && '.,'.includes(tileAt(n.x, n.y)) && !(n.x === av.x && n.y === av.y)) {
        r.from = r.tile;
        r.tile = n;
        r.p = 0;
        if (d.x) r.facing = d.x;
      }
    }

    // The crab scuttles sideways along the beach.
    const cb = this.crab;
    if (Math.abs(cb.target - cb.x) < 1) {
      cb.wait -= dt;
      if (cb.wait <= 0) {
        cb.target = rnd(2, 14) * T;
        cb.wait = rnd(1, 3);
      }
    } else {
      cb.x += Math.sign(cb.target - cb.x) * Math.min(Math.abs(cb.target - cb.x), 22 * dt);
    }

    // The lizard darts about on the desert edge.
    const lz = this.lizard;
    if (Math.abs(lz.target - lz.y) < 1) {
      lz.wait -= dt;
      if (lz.wait <= 0) {
        lz.target = rnd(1.5, 14) * T;
        lz.wait = rnd(1.5, 4);
      }
    } else {
      lz.y += Math.sign(lz.target - lz.y) * Math.min(Math.abs(lz.target - lz.y), 45 * dt);
    }

    // A sailboat drifts along the coast.
    this.boat.x += 7 * dt;
    if (this.boat.x > (v.x0 + v.cols) * T + 20) this.boat.x = v.x0 * T - 30;

    // Butterflies flit around the flowers.
    for (const f of this.flies) {
      f.t += dt;
      f.x = f.home.x + Math.sin(f.t * 0.9) * 14 + Math.sin(f.t * 2.3) * 4;
      f.y = f.home.y + Math.cos(f.t * 1.3) * 7 + Math.sin(f.t * 3.1) * 2;
    }

    // Now and then a fish jumps out of the sea.
    this.nextJump -= dt;
    if (this.jump) {
      this.jump.t += dt * 1.3;
      if (this.jump.t > 1.4) this.jump = null;
    } else if (this.nextJump <= 0) {
      this.nextJump = rnd(3, 7);
      const sea = this.water.filter((w) => tileAt(w.x, w.y) === 'W' && Math.abs(w.x - 16) > 1);
      if (sea.length) {
        const w = sea[Math.floor(Math.random() * sea.length)];
        this.jump = { x: w.x * T + 4, y: w.y * T + 10, t: 0 };
      }
    }
    this.gullFlap = Math.max(0, this.gullFlap - dt);
    if (Math.random() < dt * 0.15) this.gullFlap = 0.6;
  }

  /** Everything on the ground, drawn under the avatar. */
  drawGround(c: Ctx, t: number) {
    // flowing river, rolling sea
    for (const w of this.water) {
      const ox = w.x * T;
      const oy = w.y * T;
      if (tileAt(w.x, w.y) === '~') {
        for (let i = 0; i < 2; i++) {
          const y = (hash(w.x, w.y, 400 + i) * 16 + t * 10) % 16;
          const x = 3 + Math.floor(hash(w.x, w.y, 410 + i) * 9);
          rect(c, P.waterLight, ox + x, oy + Math.floor(y), 3, 1);
        }
      } else {
        const x = (hash(w.x, w.y, 420) * 16 + Math.sin(t * 0.8 + w.y) * 3 + 16) % 12;
        rect(c, P.waterLight, ox + 2 + Math.floor(x), oy + 5 + Math.floor(hash(w.x, w.y, 430) * 8), 3, 1);
      }
    }
    for (const f of this.falls) {
      for (let i = 0; i < 4; i++) {
        const y = (hash(f.x, f.y, 440 + i) * 16 + t * 40) % 16;
        rect(c, P.foam, f.x * T + 2 + i * 3, f.y * T + Math.floor(y), 1, 4);
      }
    }
    // surf washing up and back
    for (const s of this.shore) {
      const reach = Math.round((Math.sin(t * 1.4 + s.x * 0.35) + 1) * 2);
      rect(c, P.foam, s.x * T, s.y * T - reach, T, 2);
      rect(c, P.water, s.x * T, s.y * T + 2 - reach, T, 1);
    }

    // swaying trees: each leans now and then, out of step with its neighbours
    this.swayers.forEach((s, i) => {
      const w = Math.sin(t * 1.1 + s.x * 0.8 + s.y * 0.5);
      if (Math.abs(w) < 0.55) return;
      const cell = i * 2 + (w < 0 ? 0 : 1);
      c.drawImage(this.atlas, (cell % 64) * T, Math.floor(cell / 64) * T, T, T, s.x * T, s.y * T, T, T);
    });

    for (const l of this.lamps) lampGlow(c, l.x, l.y, t);
    for (const lm of this.landmarks) animateBuilding(c, lm.building, lm.x, lm.y, t);

    // sailboat
    const bx = Math.round(this.boat.x);
    const by = (MAP_H - 1) * T + 2 + Math.round(Math.sin(t * 1.6) * 1);
    rect(c, P.outline, bx, by + 9, 16, 4);
    rect(c, P.wood, bx + 1, by + 10, 14, 2);
    rect(c, P.outline, bx + 7, by - 4, 1, 13);
    rect(c, P.white, bx + 8, by - 3, 5, 10);
    rect(c, P.red, bx + 2, by, 5, 7);
    rect(c, P.foam, bx - 3 + Math.round(Math.sin(t * 3)), by + 12, 3, 1);

    // ducks
    for (const d of this.ducks) {
      const x = Math.round(d.x - 3);
      const y = Math.round(d.y + Math.sin(t * 3 + d.min) * 0.6);
      const head = d.dir > 0 ? y + 6 : y - 1; // head leads
      rect(c, P.waterLight, x - 1, d.dir > 0 ? y - 2 : y + 7, 1, 2); // wake
      rect(c, P.waterLight, x + 7, d.dir > 0 ? y - 2 : y + 7, 1, 2);
      rect(c, P.outline, x - 1, y, 8, 7);
      rect(c, P.trunk, x, y + 1, 6, 5);
      rect(c, P.white, x + 1, y + 3, 4, 1);
      rect(c, P.outline, x + 1, head - 1, 4, 4);
      rect(c, P.leafDark, x + 2, head, 2, 2);
      rect(c, P.yellow, x + 2, d.dir > 0 ? head + 2 : head - 1, 2, 1);
    }

    // rabbits
    for (const r of this.rabbits) {
      const p = r.p;
      const x = (r.from.x + (r.tile.x - r.from.x) * p) * T + 4;
      const y = (r.from.y + (r.tile.y - r.from.y) * p) * T + 6 - Math.sin(Math.PI * p) * 4;
      this.rabbit(c, Math.round(x), Math.round(y), r.facing, p < 1);
    }

    // crab
    const cx = Math.round(this.crab.x);
    const cy = (MAP_H - 2) * T + 7;
    const scuttle = Math.abs(this.crab.target - this.crab.x) > 1 && Math.floor(t * 10) % 2 === 0;
    rect(c, P.outline, cx - 1, cy - 1, 9, 5);
    rect(c, P.red, cx, cy, 7, 3);
    rect(c, P.outline, cx + 1, cy - 3, 1, 2);
    rect(c, P.outline, cx + 5, cy - 3, 1, 2);
    rect(c, P.red, cx - 3, cy - 2, 2, 2);
    rect(c, P.red, cx + 8, cy - 2, 2, 2);
    for (let i = 0; i < 3; i++) {
      px(c, P.outline, cx + i * 2 + (scuttle ? 1 : 0), cy + 4);
    }

    // lizard on the desert edge
    const lx = (MAP_W - 1) * T + 4;
    const ly = Math.round(this.lizard.y);
    const up = this.lizard.target < this.lizard.y;
    rect(c, P.outline, lx - 1, ly - 1, 4, 9);
    rect(c, P.leafDark, lx, ly, 2, 7);
    rect(c, P.leafDark, lx + (up ? 0 : 0), up ? ly + 7 : ly - 3, 1, 3); // tail
    px(c, P.leaf, lx - 1, ly + 2);
    px(c, P.leaf, lx + 2, ly + 4);

    // seagull at the end of the pier
    const gx = 16 * T + 5;
    const gy = (MAP_H - 1) * T + 5;
    {
      rect(c, P.outline, gx - 1, gy - 1, 7, 6);
      rect(c, P.white, gx, gy, 5, 4);
      rect(c, P.roofSlate, gx + 1, gy + 1, 3, 2);
      rect(c, P.yellow, gx + 5, gy, 2, 1);
      if (this.gullFlap > 0 && Math.floor(t * 12) % 2) {
        rect(c, P.white, gx - 3, gy - 2, 3, 1);
        rect(c, P.white, gx + 5, gy - 2, 3, 1);
      }
    }

    // a fish leaps
    if (this.jump) {
      const j = this.jump;
      if (j.t < 1) {
        const fx = j.x + j.t * 10;
        const fy = j.y - Math.sin(Math.PI * j.t) * 12;
        rect(c, P.outline, fx - 1, fy - 1, 6, 4);
        rect(c, P.roofGold, fx, fy, 4, 2);
      } else {
        const r = (j.t - 1) * 15;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          px(c, P.foam, j.x + 10 + Math.cos(a) * r, j.y + Math.sin(a) * r * 0.5);
        }
      }
    }
  }

  /** Things in the air, drawn over the avatar. */
  drawSky(c: Ctx, t: number) {
    for (const f of this.flies) {
      const open = Math.floor(t * 12 + f.home.x) % 2 === 0;
      rect(c, P.outline, f.x, f.y, 1, 3);
      if (open) {
        rect(c, f.col, f.x - 2, f.y, 2, 2);
        rect(c, f.col, f.x + 1, f.y, 2, 2);
      } else {
        rect(c, f.col, f.x - 1, f.y, 1, 2);
        rect(c, f.col, f.x + 1, f.y, 1, 2);
      }
    }
    for (const b of this.birds) {
      const x = Math.round(b.x);
      const y = Math.round(b.y + Math.sin(b.phase * 0.2) * 3);
      rect(c, P.shadow, x + 1, y + 26, 4, 1);
      const up = Math.sin(b.phase) > 0;
      if (up) {
        for (const [dx, dy] of [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0]]) px(c, P.outline, x + dx, y + dy);
      } else {
        for (const [dx, dy] of [[0, 2], [1, 1], [2, 1], [3, 1], [4, 2]]) px(c, P.outline, x + dx, y + dy);
      }
    }
  }

  private rabbit(c: Ctx, x: number, y: number, facing: number, hopping: boolean) {
    const fur = '#cfa77d';
    const f = (dx: number) => (facing > 0 ? x + dx : x + 7 - dx);
    rect(c, P.shadow, x, y + 7 + (hopping ? 3 : 0), 8, 1);
    rect(c, P.outline, Math.min(f(0), f(6)), y + 2, 8, 6);
    rect(c, fur, Math.min(f(1), f(5)), y + 3, 6, 4);
    // head and ears toward the front
    rect(c, P.outline, Math.min(f(4), f(7)), y - 1, 4, 5);
    rect(c, fur, Math.min(f(5), f(6)), y, 2, 3);
    rect(c, P.outline, f(5), y - 4, 1, 4);
    rect(c, P.outline, f(6), y - 3, 1, 3);
    px(c, P.outline, f(6), y + 1); // eye
    px(c, P.white, f(0), y + 4); // tail
  }
}
