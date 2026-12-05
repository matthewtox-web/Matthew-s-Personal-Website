import '@fontsource/press-start-2p/400.css';
import './style.css';
import content from './content.json';
import type { Content, Landmark } from './types';
import { BUILDINGS, MAP_W, MAP_H, TILE } from './world/map';
import { renderWorld, sizeCanvas, MAP_PX_W, MAP_PX_H, type View } from './world/renderer';
import { Avatar, Grid } from './world/avatar';
import type { Facing } from './world/draw';
import { createPageDialog, renderListView } from './pages';

const data = content as Content;
const landmarks = data.landmarks;
const debug = new URLSearchParams(location.search).has('debug');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
      touch ? 'Tap to walk · Tap a building to go in' : 'Arrows / WASD to walk · Click a building to go in'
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
let spriteCtx: CanvasRenderingContext2D | null = null;
let view: View | null = null;
let tilePx = TILE; // size of one tile on screen, in CSS px
let core = { left: 0, top: 0 }; // valley's top-left on screen
/** Horizontal camera range. On wide screens min === max (no panning). */
let camRange = { min: 0, max: 0 };
let manualCam = false; // true while the visitor has dragged/tabbed the view
let viewW = 0;

/** Phones get a closer zoom (at least this scale) and pan sideways. */
const MIN_ZOOM = 1.25;

const page = createPageDialog(() => {
  avatar.paused = false;
  avatar.stepOut();
  history.replaceState(null, '', location.pathname + location.search);
});

function openPage(lm: Landmark) {
  avatar.paused = true;
  avatar.releaseAll();
  page.open(lm);
  history.replaceState(null, '', `#${lm.id}`);
}

avatar.onEnter = openPage;
avatar.onFirstMove = () => hint.classList.add('gone');

buildOverlay();
fit();
new ResizeObserver(fit).observe(world);

/**
 * Scale the valley to fit under the banner. On narrow screens it is zoomed in
 * and the camera pans sideways; generated scenery fills everything else.
 */
function fit() {
  const W = world.clientWidth;
  const H = world.clientHeight;
  if (!W || !H) return;
  viewW = W;
  const top = banner.offsetTop + banner.offsetHeight + 4;
  const pad = W < 600 ? 4 : 20;
  const availH = H - top - pad;
  const fitS = Math.min((W - pad * 2) / MAP_PX_W, availH / MAP_PX_H);
  const s = Math.max(0.3, fitS, Math.min(MIN_ZOOM, availH / MAP_PX_H));
  tilePx = TILE * s;
  const coreW = MAP_PX_W * s;
  const coreH = MAP_PX_H * s;
  const pan = coreW > W;
  camRange = pan ? { min: W - coreW, max: 0 } : { min: (W - coreW) / 2, max: (W - coreW) / 2 };
  core.top = top + Math.max(0, (availH - coreH) / 2);
  core.left = cameraTarget();

  Object.assign(overlay.style, { left: '0', top: '0', width: `${coreW}px`, height: `${coreH}px` });
  world.style.setProperty('--s', String(s));

  const x0 = -Math.ceil(camRange.max / tilePx);
  const y0 = -Math.ceil(core.top / tilePx);
  const x1 = MAP_W + Math.ceil((W - camRange.min - coreW) / tilePx);
  const y1 = MAP_H + Math.ceil((H - core.top - coreH) / tilePx);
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
  }
  applyCam();
}

function clampCam(left: number) {
  return Math.max(camRange.min, Math.min(camRange.max, left));
}

/** Camera position that centers the avatar (clamped to the valley). */
function cameraTarget() {
  return clampCam(viewW / 2 - (avatar.pos.x + 0.5) * tilePx);
}

function applyCam() {
  cam.style.transform = `translate(${Math.round(core.left)}px, ${Math.round(core.top)}px)`;
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  avatar.update(dt);
  if (avatar.moving) manualCam = false;
  if (!manualCam && camRange.min !== camRange.max) {
    const target = cameraTarget();
    core.left += (target - core.left) * Math.min(1, dt * 8);
    applyCam();
  }
  if (spriteCtx && view) {
    spriteCtx.save();
    spriteCtx.setTransform(1, 0, 0, 1, 0, 0);
    spriteCtx.clearRect(0, 0, spritesCanvas.width, spritesCanvas.height);
    spriteCtx.restore();
    avatar.draw(spriteCtx);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Drag to look around (only matters when the valley is wider than the screen).
let drag: { x: number; left: number; moved: boolean } | null = null;
let dragged = false;
world.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, left: core.left, moved: false };
});
world.addEventListener('pointermove', (e) => {
  if (!drag || camRange.min === camRange.max) return;
  const dx = e.clientX - drag.x;
  if (!drag.moved && Math.abs(dx) < 8) return;
  drag.moved = true;
  manualCam = true;
  core.left = clampCam(drag.left + dx);
  applyCam();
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
  core.left = clampCam(viewW / 2 - (el.offsetLeft + el.offsetWidth / 2));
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
  // Keyboard activation (detail 0) or reduced motion: open right away.
  if (e.detail === 0 || reducedMotion) openPage(lm);
  else avatar.visit(lm);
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
