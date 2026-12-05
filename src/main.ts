import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import './style.css';
import content from './content.json';
import type { Content, Landmark } from './types';
import { BUILDINGS, MAP_W, MAP_H } from './world/map';
import { renderWorld, MAP_PX_W, MAP_PX_H } from './world/renderer';

const data = content as Content;
const debug = new URLSearchParams(location.search).has('debug');

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <header class="topbar">
    <div class="brand">
      <h1 class="pixel">${data.site.name}</h1>
      <p class="tagline">${data.site.tagline}</p>
    </div>
  </header>
  <main class="stage-wrap" id="stage-wrap">
    <div class="stage" id="stage">
      <canvas id="map" role="img"
        aria-label="Pixel-art map of a mountain valley with a river. Buildings: ${data.landmarks
          .map((l) => l.label)
          .join(', ')}."></canvas>
      <div class="overlay" id="overlay"></div>
    </div>
  </main>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#map')!;
const overlay = document.querySelector<HTMLDivElement>('#overlay')!;
const stage = document.querySelector<HTMLDivElement>('#stage')!;
const wrap = document.querySelector<HTMLDivElement>('#stage-wrap')!;

renderWorld(canvas, data.landmarks, debug);
buildOverlay(data.landmarks);
fit();
new ResizeObserver(fit).observe(wrap);

/** Scale the map to fit the space available, keeping its aspect ratio. */
function fit() {
  const pad = wrap.clientWidth < 600 ? 8 : 24;
  const w = wrap.clientWidth - pad * 2;
  const h = wrap.clientHeight - pad * 2;
  const s = Math.max(0.4, Math.min(w / MAP_PX_W, h / MAP_PX_H));
  stage.style.width = `${Math.floor(MAP_PX_W * s)}px`;
  stage.style.height = `${Math.floor(MAP_PX_H * s)}px`;
  stage.style.setProperty('--s', String(s));
}

function pct(v: number, of: number) {
  return `${(v / of) * 100}%`;
}

function place(el: HTMLElement, x: number, y: number, w: number, h: number) {
  el.style.left = pct(x, MAP_W);
  el.style.top = pct(y, MAP_H);
  el.style.width = pct(w, MAP_W);
  el.style.height = pct(h, MAP_H);
}

/** Invisible, focusable hit areas over each building and sign, plus sign labels. */
function buildOverlay(landmarks: Landmark[]) {
  for (const lm of landmarks) {
    const b = BUILDINGS[lm.building];

    const hit = document.createElement('button');
    hit.className = 'hotspot';
    hit.dataset.id = lm.id;
    hit.setAttribute('aria-label', `${lm.label}: ${lm.title}`);
    place(hit, lm.x, lm.y, b.w, b.h);
    overlay.append(hit);

    const s = lm.sign ?? { x: lm.x, y: lm.y };
    if (lm.sign) {
      const signHit = document.createElement('button');
      signHit.className = 'hotspot sign-hit';
      signHit.dataset.id = lm.id;
      signHit.tabIndex = -1;
      signHit.setAttribute('aria-hidden', 'true');
      place(signHit, s.x, s.y, 1, 1);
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
