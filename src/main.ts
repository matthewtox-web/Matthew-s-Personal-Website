import '@fontsource/press-start-2p/400.css';
import './style.css';
import content from './content.json';
import type { Content, Landmark } from './types';
import { BUILDINGS, MAP_W, MAP_H, TILE } from './world/map';
import { renderWorld, sizeCanvas, MAP_PX_W, MAP_PX_H, type View } from './world/renderer';
import { Avatar, Grid } from './world/avatar';
import { Life } from './world/life';
import type { Facing } from './world/draw';
import { createPageDialog, renderListView } from './pages';

const data = content as Content;
const landmarks = data.landmarks;
const debug = new URLSearchParams(location.search).has('debug');
const touch = matchMedia('(pointer: coarse)').matches;

/* ---------- DOM ---------- */

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="banner-wrap" id="banner">
    <div class="banner">
      <span class="roll" aria-hidden="true"></span>
      <div class="board">
        <h1 class="pixel">${data.site.name}</h1>
        <p class="tagline">${data.site.tagline}</p>
      </div>
      <span class="roll" aria-hidden="true"></span>
    </div>
  </header>
  <button class="view-toggle btn pixel" id="view-toggle" type="button" aria-pressed="false">List view</button>
  <main class="world" id="world">
    <div class="cam" id="cam">
    <canvas id="terrain" role="img"
      aria-label="Pixel-art valley with mountains, a river and a small town. Buildings: ${landmarks
        .map((l) => l.label)
        .join(', ')}. Use the buttons over each building, or List view, to read about each one."></canvas>
    <canvas id="sprites" aria-hidden="true"></canvas>
    <div class="overlay" id="overlay"></div>
    </div>
    <p class="hint pixel" id="hint">${
      touch
        ? 'Tap a building to go in · Drag to look around'
        : 'Click a building to go in · Arrows/WASD to walk'
    }</p>
  </main>
  <section class="list-view" id="list" hidden aria-label="All content"></section>
`;

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const world = $<HTMLElement>('#world');
const terrain = $<HTMLCanvasElement>('#terrain');
const spritesCanvas = $<HTMLCanvasElement>('#sprites');
const overlay = $<HTMLDivElement>('#overlay');
const cam = $<HTMLDivElement>('#cam');
const banner = $<HTMLElement>('#banner');
const hint = $<HTMLElement>('#hint');
const toggle = $<HTMLButtonElement>('#view-toggle');
const list = $<HTMLElement>('#list');

/* ---------- World + avatar ---------- */

const grid = new Grid(landmarks);
const avatar = new Avatar(grid);
const life = new Life(landmarks, grid, () => avatar.tile);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let clock = 0;
let spriteCtx: CanvasRenderingContext2D | null = null;
let view: View | null = null;
let tilePx = TILE; // size of one tile on screen, in CSS px
let core = { left: 0, top: 0 }; // valley's top-left on screen (the camera)
/** Camera limits per axis. When the valley fits on an axis, min === max. */
let camX = { min: 0, max: 0 };
let camY = { min: 0, max: 0 };
let screen = { w: 0, h: 0, top: 0 };
let manualCam = false; // true after the visitor scrolls/drags/tabs the view

/** Where the avatar reappears when the open page closes. */
let spawnAfterClose: { x: number; y: number } | null = null;

const page = createPageDialog(() => {
  avatar.paused = false;
  if (spawnAfterClose) {
    avatar.spawn(spawnAfterClose);
    manualCam = false;
  }
  spawnAfterClose = null;
  history.replaceState(null, '', location.pathname + location.search);
});

/** Open a building's page. The avatar reappears outside it when the page closes. */
function openPage(lm: Landmark, spawn = true) {
  avatar.paused = true;
  avatar.releaseAll();
  spawnAfterClose = spawn ? grid.outsideOf(lm) : null;
  page.open(lm);
  history.replaceState(null, '', `#${lm.id}`);
}

// Walking through a door: come back out of the same door. Bumping a sign: stay put.
avatar.onEnter = (lm) => {
  const door = grid.doorOf(lm);
  const atDoor = lm.building !== 'signpost' && door.x === avatar.tile.x && door.y === avatar.tile.y;
  openPage(lm, atDoor);
};
avatar.onFirstMove = () => hint.classList.add('gone');

buildOverlay();
fit();
new ResizeObserver(fit).observe(world);

/**
 * Size the valley so its elements are big: it fills the screen width (within
 * limits) and the camera scrolls to show the rest. Scenery fills any gaps.
 */
function fit() {
  const W = world.clientWidth;
  const H = world.clientHeight;
  if (!W || !H) return;
  const first = screen.w === 0;
  const top = banner.offsetTop + banner.offsetHeight + 4;
  screen = { w: W, h: H, top };
  const availH = H - top;
  // Show the whole valley; phones zoom in enough to read and pan sideways.
  const s = Math.max(Math.min(W / MAP_PX_W, availH / MAP_PX_H), Math.min(1.8, availH / MAP_PX_H), 0.3);
  tilePx = TILE * s;
  const coreW = MAP_PX_W * s;
  const coreH = MAP_PX_H * s;
  camX = coreW > W ? { min: W - coreW, max: 0 } : { min: (W - coreW) / 2, max: (W - coreW) / 2 };
  // When there's spare height, keep the valley under the banner: the sea fills below.
  camY = coreH > availH ? { min: H - coreH, max: top } : { min: top, max: top };

  Object.assign(overlay.style, { left: '0', top: '0', width: `${coreW}px`, height: `${coreH}px` });
  world.style.setProperty('--s', String(s));

  const x0 = -Math.ceil(camX.max / tilePx);
  const y0 = -Math.ceil(camY.max / tilePx);
  const x1 = MAP_W + Math.ceil((W - camX.min - coreW) / tilePx);
  const y1 = MAP_H + Math.ceil((H - camY.min - coreH) / tilePx);
  const next: View = { x0, y0, cols: x1 - x0, rows: y1 - y0 };

  for (const cv of [terrain, spritesCanvas]) {
    Object.assign(cv.style, {
      left: `${x0 * tilePx}px`,
      top: `${y0 * tilePx}px`,
      width: `${next.cols * tilePx}px`,
      height: `${next.rows * tilePx}px`,
    });
  }
  if (!view || JSON.stringify(view) !== JSON.stringify(next)) {
    view = next;
    renderWorld(terrain, view, landmarks, debug);
    spriteCtx = sizeCanvas(spritesCanvas, view);
    life.setView(view);
  }
  // First view: the town's main road in the middle, avatar in sight.
  if (first) {
    core = clampCore({ left: (W - coreW) / 2, top: (H + top) / 2 - (MAP_H / 2) * tilePx });
    core = cameraTarget();
  } else {
    core = clampCore(core);
  }
  applyCam();
}

function clamp(v: number, r: { min: number; max: number }) {
  return Math.max(r.min, Math.min(r.max, v));
}
function clampCore(c: { left: number; top: number }) {
  return { left: clamp(c.left, camX), top: clamp(c.top, camY) };
}

/** Move the camera only as much as needed to keep the avatar in the middle area. */
function cameraTarget() {
  const { x, y } = avatar.pos;
  const ax = core.left + (x + 0.5) * tilePx;
  const ay = core.top + (y + 0.5) * tilePx;
  const bandX = [screen.w * 0.3, screen.w * 0.7];
  const bandY = [screen.top + (screen.h - screen.top) * 0.25, screen.h * 0.75];
  let { left, top } = core;
  if (ax < bandX[0]) left += bandX[0] - ax;
  if (ax > bandX[1]) left -= ax - bandX[1];
  if (ay < bandY[0]) top += bandY[0] - ay;
  if (ay > bandY[1]) top -= ay - bandY[1];
  return clampCore({ left, top });
}

function applyCam() {
  cam.style.transform = `translate(${Math.round(core.left)}px, ${Math.round(core.top)}px)`;
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  avatar.update(dt);
  if (!still) {
    clock += dt;
    life.update(dt);
  }
  if (avatar.moving) manualCam = false;
  if (!manualCam) {
    const t = cameraTarget();
    const k = Math.min(1, dt * 6);
    core = { left: core.left + (t.left - core.left) * k, top: core.top + (t.top - core.top) * k };
    applyCam();
  }
  if (spriteCtx && view) {
    spriteCtx.save();
    spriteCtx.setTransform(1, 0, 0, 1, 0, 0);
    spriteCtx.clearRect(0, 0, spritesCanvas.width, spritesCanvas.height);
    spriteCtx.restore();
    life.drawGround(spriteCtx, clock);
    avatar.draw(spriteCtx);
    life.drawSky(spriteCtx, clock);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function lookAround(dx: number, dy: number) {
  manualCam = true;
  core = clampCore({ left: core.left + dx, top: core.top + dy });
  applyCam();
}

// Scroll wheel / trackpad looks around.
world.addEventListener(
  'wheel',
  (e) => {
    if (page.isOpen) return;
    e.preventDefault();
    lookAround(-e.deltaX, -e.deltaY);
  },
  { passive: false },
);

// Drag to look around.
let drag: { x: number; y: number; moved: boolean } | null = null;
let dragged = false;
world.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: false };
});
world.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  drag.moved = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  lookAround(dx, dy);
});
addEventListener('pointerup', () => {
  dragged = !!drag?.moved;
  drag = null;
});
// A drag is not a click: swallow the click that follows it.
world.addEventListener(
  'click',
  (e) => {
    if (dragged) {
      e.stopPropagation();
      dragged = false;
    }
  },
  true,
);
// Tabbing to an off-screen building pans to it (keyboard focus only, so taps don't shift the map).
overlay.addEventListener('focusin', (e) => {
  const el = e.target as HTMLElement;
  if (!el.matches(':focus-visible')) return;
  manualCam = true;
  core = clampCore({
    left: screen.w / 2 - (el.offsetLeft + el.offsetWidth / 2),
    top: (screen.h + screen.top) / 2 - (el.offsetTop + el.offsetHeight / 2),
  });
  applyCam();
});

/* ---------- Overlay: focusable hit areas + sign labels ---------- */

function pct(v: number, of: number) {
  return `${(v / of) * 100}%`;
}

function place(el: HTMLElement, x: number, y: number, w: number, h: number) {
  el.style.left = pct(x, MAP_W);
  el.style.top = pct(y, MAP_H);
  el.style.width = pct(w, MAP_W);
  el.style.height = pct(h, MAP_H);
}

function activate(e: MouseEvent, lm: Landmark) {
  e.stopPropagation();
  openPage(lm);
}

function buildOverlay() {
  for (const lm of landmarks) {
    const b = BUILDINGS[lm.building];

    const hit = document.createElement('button');
    hit.className = 'hotspot';
    hit.type = 'button';
    hit.setAttribute('aria-label', `Open ${lm.label}: ${lm.title}`);
    place(hit, lm.x, lm.y, b.w, b.h);
    hit.addEventListener('click', (e) => activate(e, lm));
    overlay.append(hit);

    const s = lm.sign ?? { x: lm.x, y: lm.y };
    if (lm.sign) {
      const signHit = document.createElement('button');
      signHit.className = 'hotspot sign-hit';
      signHit.type = 'button';
      signHit.tabIndex = -1;
      signHit.setAttribute('aria-hidden', 'true');
      place(signHit, s.x, s.y, 1, 1);
      signHit.addEventListener('click', (e) => activate(e, lm));
      overlay.append(signHit);
    }

    const label = document.createElement('div');
    label.className = 'sign-label pixel';
    label.textContent = lm.label;
    label.setAttribute('aria-hidden', 'true');
    label.style.left = pct(s.x + 0.5, MAP_W);
    label.style.top = pct(s.y + 0.35, MAP_H);
    overlay.append(label);
  }
}

/* ---------- Input ---------- */

const KEYS: Record<string, Facing> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

addEventListener('keydown', (e) => {
  const dir = KEYS[e.key];
  if (!dir || page.isOpen || !list.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.target as HTMLElement).closest('input, textarea, select, a')) return;
  e.preventDefault();
  avatar.press(dir);
});
addEventListener('keyup', (e) => {
  const dir = KEYS[e.key];
  if (dir) avatar.release(dir);
});
addEventListener('blur', () => avatar.releaseAll());

// Click/tap empty ground to walk there.
world.addEventListener('click', (e) => {
  if (page.isOpen) return;
  const r = world.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left - core.left) / tilePx);
  const y = Math.floor((e.clientY - r.top - core.top) / tilePx);
  avatar.goTo({ x: Math.max(0, Math.min(MAP_W - 1, x)), y: Math.max(0, Math.min(MAP_H - 1, y)) });
});

/* ---------- List view ---------- */

renderListView(list, data.site.name, data.site.tagline, landmarks);

function setListView(on: boolean) {
  list.hidden = !on;
  world.hidden = on;
  toggle.textContent = on ? 'Map view' : 'List view';
  toggle.setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('listing', on);
  avatar.releaseAll();
  if (on) list.scrollTop = 0;
  else fit();
}
toggle.addEventListener('click', () => setListView(list.hidden === true));

/* ---------- Deep links: /#academic opens that page ---------- */

function openFromHash() {
  const lm = landmarks.find((l) => `#${l.id}` === location.hash);
  if (lm && !page.isOpen) openPage(lm);
}
openFromHash();
addEventListener('hashchange', openFromHash);

if (import.meta.env.DEV) Object.assign(window, { __avatar: avatar });
