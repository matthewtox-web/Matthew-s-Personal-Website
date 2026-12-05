import { TILE as T, MAP_W, MAP_H, BUILDINGS, FUTURE_LOTS } from './map';
import { drawTile, drawBuilding, sign, rect } from './draw';
import type { Landmark } from '../types';

export const MAP_PX_W = MAP_W * T;
export const MAP_PX_H = MAP_H * T;

/** A tile-aligned window onto the world, in valley tile coordinates. */
export interface View {
  x0: number;
  y0: number;
  cols: number;
  rows: number;
}

export function sizeCanvas(canvas: HTMLCanvasElement, v: View) {
  canvas.width = v.cols * T;
  canvas.height = v.rows * T;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  // Draw in valley coordinates: (0,0) is the valley's top-left tile.
  c.setTransform(1, 0, 0, 1, -v.x0 * T, -v.y0 * T);
  return c;
}

/** Draws the static world (terrain, scenery, buildings, signs). */
export function renderWorld(canvas: HTMLCanvasElement, v: View, landmarks: Landmark[], debug = false) {
  const c = sizeCanvas(canvas, v);

  for (let y = v.y0; y < v.y0 + v.rows; y++) {
    for (let x = v.x0; x < v.x0 + v.cols; x++) drawTile(c, x, y);
  }

  // Back-to-front so lower buildings overlap upper ones.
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
