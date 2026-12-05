import { TILE as T, MAP_W, MAP_H, BUILDINGS, FUTURE_LOTS } from './map';
import { drawTile, drawBuilding, sign, rect } from './draw';
import type { Landmark } from '../types';

export const MAP_PX_W = MAP_W * T;
export const MAP_PX_H = MAP_H * T;

/** Draws the static world once onto the given canvas. */
export function renderWorld(canvas: HTMLCanvasElement, landmarks: Landmark[], debug = false) {
  canvas.width = MAP_PX_W;
  canvas.height = MAP_PX_H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;

  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) drawTile(c, x, y);

  // Draw back-to-front so lower buildings overlap upper ones.
  const sorted = [...landmarks].sort((a, b) => bottom(a) - bottom(b));
  for (const lm of sorted) {
    drawBuilding(c, lm.building, lm.x, lm.y);
    if (lm.sign) sign(c, lm.sign.x, lm.sign.y);
  }

  if (debug) {
    c.globalAlpha = 0.25;
    for (let x = 0; x <= MAP_W; x++) rect(c, '#000', x * T, 0, 1, MAP_PX_H);
    for (let y = 0; y <= MAP_H; y++) rect(c, '#000', 0, y * T, MAP_PX_W, 1);
    c.globalAlpha = 0.35;
    for (const lot of FUTURE_LOTS) rect(c, '#fff', lot.x * T, lot.y * T, lot.w * T, lot.h * T);
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.font = '6px monospace';
    for (let x = 0; x < MAP_W; x++) c.fillText(String(x), x * T + 2, 7);
    for (let y = 1; y < MAP_H; y++) c.fillText(String(y), 2, y * T + 7);
  }
}

function bottom(lm: Landmark) {
  return lm.y + BUILDINGS[lm.building].h;
}
