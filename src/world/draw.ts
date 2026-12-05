/**
 * All map art is drawn here in code: original pixel art, no external tilesets.
 * Each function draws at pixel offset (ox, oy) on a 1:1 canvas.
 */
import { P } from './palette';
import { TILE as T, tileAt, BUILDINGS, type BuildingKind } from './map';
import { hash } from './noise';

type Ctx = CanvasRenderingContext2D;

export function rect(c: Ctx, col: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}
const px = (c: Ctx, col: string, x: number, y: number) => rect(c, col, x, y, 1, 1);

/** Draw a sprite from text rows; '.' is transparent. */
export function sprite(c: Ctx, rows: string[], pal: Record<string, string>, ox: number, oy: number) {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const col = pal[row[x]];
      if (col) px(c, col, ox + x, oy + y);
    }
  }
}

function ellipse(c: Ctx, col: string, cx: number, cy: number, rx: number, ry: number) {
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) px(c, col, cx + x, cy + y);
    }
  }
}

/* ---------- Terrain ---------- */

export function grass(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, P.grass, ox, oy, T, T);
  for (let i = 0; i < 5; i++) {
    const x = ox + 1 + Math.floor(hash(tx, ty, i) * 13);
    const y = oy + 2 + Math.floor(hash(tx, ty, i + 9) * 12);
    if (i < 3) {
      // little grass tuft "v"
      px(c, P.grassDark, x, y);
      px(c, P.grassDark, x + 2, y);
      px(c, P.grassDark, x + 1, y + 1);
    } else {
      px(c, P.grassLight, x, y);
    }
  }
}

export function flowers(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  grass(c, ox, oy, tx, ty);
  const petals = [P.white, P.pink, P.yellow];
  for (let i = 0; i < 3; i++) {
    const x = ox + 2 + Math.floor(hash(tx, ty, i + 20) * 11);
    const y = oy + 2 + Math.floor(hash(tx, ty, i + 30) * 11);
    const col = petals[Math.floor(hash(tx, ty, i + 40) * petals.length)];
    px(c, col, x, y - 1);
    px(c, col, x - 1, y);
    px(c, col, x + 1, y);
    px(c, col, x, y + 1);
    px(c, P.yellow === col ? P.white : P.yellow, x, y);
  }
}

const isPathLike = (ch: string) => ch === '=' || ch === '#';
const isSandy = (ch: string) => 'BDCRL'.includes(ch);

export function path(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, P.dirt, ox, oy, T, T);
  for (let i = 0; i < 4; i++) {
    const x = ox + 2 + Math.floor(hash(tx, ty, i + 50) * 12);
    const y = oy + 2 + Math.floor(hash(tx, ty, i + 60) * 12);
    px(c, i % 2 ? P.dirtDark : P.dirtLight, x, y);
  }
  // Grass fringe on sides that don't continue the path.
  const edges: [number, number, (i: number) => [number, number]][] = [
    [0, -1, (i) => [ox + i, oy]],
    [0, 1, (i) => [ox + i, oy + T - 1]],
    [-1, 0, (i) => [ox, oy + i]],
    [1, 0, (i) => [ox + T - 1, oy + i]],
  ];
  for (const [dx, dy, at] of edges) {
    if (isPathLike(tileAt(tx + dx, ty + dy))) continue;
    for (let i = 0; i < T; i++) {
      const [x, y] = at(i);
      px(c, P.dirtDark, x - dx, y - dy);
      const sandy = isSandy(tileAt(tx + dx, ty + dy));
      const light = hash(tx * 3 + i, ty, dx + dy * 7) > 0.35;
      px(c, sandy ? (light ? P.sand : P.sandDark) : light ? P.grass : P.grassDark, x, y);
    }
  }
}

export const isWater = (ch: string) => '~#WyQ'.includes(ch);

/** Static river body. Moving ripples are drawn per frame by the renderer. */
export function water(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, P.water, ox, oy, T, T);
  const sides: [number, number, number, number, number, number][] = [
    // dx, dy, x, y, w, h (bank strip)
    [-1, 0, ox, oy, 2, T],
    [1, 0, ox + T - 2, oy, 2, T],
    [0, -1, ox, oy, T, 2],
    [0, 1, ox, oy + T - 2, T, 2],
  ];
  for (const [dx, dy, x, y, w, h] of sides) {
    const n = tileAt(tx + dx, ty + dy);
    if (isWater(n)) continue;
    rect(c, isSandy(n) ? P.sandDark : P.bank, x, y, w, h);
    // darker water just inside the bank
    rect(c, P.waterDark, x + (dx === -1 ? 2 : dx === 1 ? -1 : 0), y + (dy === -1 ? 2 : dy === 1 ? -1 : 0), w === 2 ? 1 : w, h === 2 ? 1 : h);
  }
}

export function waterfall(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, P.water, ox, oy, T, T);
  for (let i = 0; i < 5; i++) {
    const x = ox + 1 + Math.floor(hash(tx, ty, i + 70) * 14);
    rect(c, P.waterLight, x, oy, 1, T);
  }
}

export function bridge(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  water(c, ox, oy, tx, ty);
  rect(c, P.outline, ox, oy + 1, T, 14);
  rect(c, P.wood, ox, oy + 2, T, 12);
  for (let x = 0; x < T; x += 4) rect(c, P.woodDark, ox + x, oy + 2, 1, 12);
  // rails
  rect(c, P.woodLight, ox, oy + 2, T, 1);
  rect(c, P.woodDark, ox, oy + 12, T, 2);
  rect(c, P.woodDark, ox + 7, oy, 2, 3);
}

export function mountain(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, P.rockDark, ox, oy, T, T);
  const apexX = 6 + Math.floor(hash(tx, ty, 80) * 5);
  const apexY = Math.floor(hash(tx, ty, 81) * 3);
  const snowLine = ty <= 1 ? apexY + 4 + Math.floor(hash(tx, ty, 82) * 2) : -1;
  for (let y = apexY; y < T; y++) {
    const t = (y - apexY) / (T - 1 - apexY);
    const left = Math.round(apexX - t * apexX);
    const right = Math.round(apexX + t * (T - 1 - apexX));
    for (let x = left; x <= right; x++) {
      let col: string = x < apexX ? P.rock : P.rockShade;
      if (x === left || x === right) col = P.outline;
      else if (y < snowLine) col = P.snow;
      px(c, col, ox + x, oy + y);
    }
  }
  // a couple of cracks
  for (let i = 0; i < 2; i++) {
    const x = ox + 4 + Math.floor(hash(tx, ty, 90 + i) * 8);
    const y = oy + 9 + Math.floor(hash(tx, ty, 95 + i) * 5);
    px(c, P.rockDark, x, y);
    px(c, P.rockDark, x + 1, y + 1);
  }
}

const TREE = [
  '.....oooooo.....',
  '...oollggggoo...',
  '..ollllgggggdo..',
  '.olllgggggggddo.',
  '.ollggggggggddo.',
  'olggggggggggdddo',
  'olgggggggggddddo',
  'oggggggggggddddo',
  'odggggggggdddddo',
  '.odgggggddddddo.',
  '.oddddddddddddo.',
  '..oodddddddddoo.',
  '....ootttTooo...',
  '......otTo......',
  '......otTo......',
  '.....ottTTo.....',
];
const TREE_PAL = { o: P.outline, l: P.leafLight, g: P.leaf, d: P.leafDark, t: P.trunk, T: P.trunkDark };
/** Rows 0-11 are canopy (can sway), rows 12-15 are trunk. */
export const TREE_CANOPY_ROWS = 12;

export function tree(c: Ctx, ox: number, oy: number, tx: number, ty: number, sway = 0) {
  grass(c, ox, oy, tx, ty);
  rect(c, P.shadow, ox + 3, oy + 14, 10, 2);
  sprite(c, TREE.slice(TREE_CANOPY_ROWS), TREE_PAL, ox, oy + TREE_CANOPY_ROWS);
  sprite(c, TREE.slice(5, TREE_CANOPY_ROWS), TREE_PAL, ox, oy + 5);
  sprite(c, TREE.slice(0, 5), TREE_PAL, ox + sway, oy);
}

/* ---------- Beach, ocean, desert, props ---------- */

export function beach(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, P.sand, ox, oy, T, T);
  for (let i = 0; i < 5; i++) {
    const x = ox + 1 + Math.floor(hash(tx, ty, i + 200) * 14);
    const y = oy + 1 + Math.floor(hash(tx, ty, i + 210) * 14);
    px(c, i < 3 ? P.sandDark : P.white, x, y);
  }
  if (hash(tx, ty, 220) < 0.18) {
    // a seashell
    const x = ox + 4 + Math.floor(hash(tx, ty, 221) * 8);
    const y = oy + 4 + Math.floor(hash(tx, ty, 222) * 8);
    rect(c, P.pink, x, y, 3, 2);
    px(c, P.white, x + 1, y);
  }
  // wet sand along the waterline
  if (tileAt(tx, ty + 1) === 'W') rect(c, P.sandDark, ox, oy + 12, T, 4);
}

export function ocean(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, ty > MAP_BOTTOM_DEEP ? P.waterDark : P.water, ox, oy, T, T);
  for (let i = 0; i < 2; i++) {
    const x = ox + 1 + Math.floor(hash(tx, ty, i + 230) * 11);
    const y = oy + 2 + Math.floor(hash(tx, ty, i + 240) * 12);
    rect(c, P.waterDark, x, y, 4, 1);
  }
  if (!isWater(tileAt(tx, ty - 1))) rect(c, P.foam, ox, oy, T, 2);
}
/** Ocean rows past this one are drawn deeper blue. */
const MAP_BOTTOM_DEEP = 19;

function pier(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  ocean(c, ox, oy, tx, ty);
  rect(c, P.outline, ox + 1, oy, 14, T);
  rect(c, P.wood, ox + 2, oy, 12, T);
  for (let y = 0; y < T; y += 4) rect(c, P.woodDark, ox + 2, oy + y, 12, 1);
  rect(c, P.woodDark, ox + 1, oy + 6, 2, 4);
  rect(c, P.woodDark, ox + 13, oy + 6, 2, 4);
}

const PALM = [
  '..gg.......gg...',
  '.gGGg.....gGGg..',
  'gG..Gg.gggG..Gg.',
  '.....gGGGGgg....',
  '...gGGgtGGgGg...',
  '..gG..gtg..Gg...',
  '.gG....t....Gg..',
  '.......tt.......',
  '........t.......',
  '........tt......',
  '.........t......',
  '.........t......',
  '.........tt.....',
  '..........t.....',
  '.........ttt....',
  '................',
];

export function palm(c: Ctx, ox: number, oy: number, tx: number, ty: number, sway = 0) {
  beach(c, ox, oy, tx, ty);
  rect(c, P.shadow, ox + 6, oy + 14, 9, 2);
  const pal = { g: P.leafDark, G: P.leaf, t: P.trunk };
  sprite(c, PALM.slice(6), pal, ox, oy + 6);
  sprite(c, PALM.slice(0, 6), pal, ox + sway, oy);
  rect(c, P.trunkDark, ox + 7, oy + 4, 2, 2); // coconuts
}

const DESERT = '#e3b26e';
const DESERT_DARK = '#c99252';

export function desert(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, DESERT, ox, oy, T, T);
  // wind ripples in the dunes
  for (let i = 0; i < 2; i++) {
    const y = oy + 3 + i * 7 + Math.floor(hash(tx, ty, i + 250) * 3);
    for (let x = 0; x < 10; x++) px(c, DESERT_DARK, ox + 2 + x + i * 2, y + Math.round(Math.sin(x / 2)));
  }
}

function cactus(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  desert(c, ox, oy, tx, ty);
  rect(c, P.shadow, ox + 5, oy + 14, 8, 2);
  const G = P.leaf;
  rect(c, P.outline, ox + 6, oy + 1, 5, 14);
  rect(c, G, ox + 7, oy + 2, 3, 13);
  rect(c, P.leafLight, ox + 7, oy + 2, 1, 12);
  rect(c, P.outline, ox + 2, oy + 5, 4, 7);
  rect(c, G, ox + 3, oy + 6, 2, 5);
  rect(c, G, ox + 4, oy + 9, 3, 2);
  rect(c, P.outline, ox + 11, oy + 3, 4, 7);
  rect(c, G, ox + 12, oy + 4, 2, 5);
  rect(c, G, ox + 10, oy + 7, 3, 2);
  px(c, P.pink, ox + 8, oy + 1); // flower
}

function desertRock(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  desert(c, ox, oy, tx, ty);
  ellipse(c, P.outline, ox + 8, oy + 10, 6, 4);
  ellipse(c, P.brick, ox + 8, oy + 10, 5, 3);
  rect(c, P.brickDark, ox + 8, oy + 10, 5, 2);
  px(c, P.roofGold, ox + 5, oy + 8);
}

function bush(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  grass(c, ox, oy, tx, ty);
  rect(c, P.shadow, ox + 3, oy + 13, 10, 2);
  ellipse(c, P.outline, ox + 8, oy + 9, 6, 5);
  ellipse(c, P.leaf, ox + 8, oy + 9, 5, 4);
  ellipse(c, P.leafLight, ox + 6, oy + 7, 2, 1);
  for (const [bx, by] of [[5, 10], [10, 8], [9, 11]]) px(c, P.red, ox + bx, oy + by);
}

function rock(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  grass(c, ox, oy, tx, ty);
  rect(c, P.shadow, ox + 3, oy + 13, 11, 2);
  ellipse(c, P.outline, ox + 8, oy + 9, 6, 5);
  ellipse(c, P.rockShade, ox + 8, oy + 9, 5, 4);
  ellipse(c, P.rock, ox + 7, oy + 8, 3, 2);
  px(c, P.leafLight, ox + 4, oy + 12); // moss
}

function lamp(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  grass(c, ox, oy, tx, ty);
  rect(c, P.shadow, ox + 6, oy + 14, 5, 2);
  rect(c, P.outline, ox + 7, oy + 4, 2, 11);
  rect(c, P.outline, ox + 5, oy, 6, 6);
  rect(c, P.yellow, ox + 6, oy + 1, 4, 4);
  rect(c, P.outline, ox + 6, oy + 14, 4, 2);
}

function lily(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  water(c, ox, oy, tx, ty);
  ellipse(c, P.leafDark, ox + 7, oy + 8, 4, 3);
  ellipse(c, P.leaf, ox + 7, oy + 7, 3, 2);
  rect(c, P.water, ox + 7, oy + 5, 1, 3); // notch
  px(c, P.pink, ox + 10, oy + 6);
  px(c, P.white, ox + 11, oy + 6);
}


export function drawTile(c: Ctx, tx: number, ty: number) {
  const ox = tx * T;
  const oy = ty * T;
  switch (tileAt(tx, ty)) {
    case 'M': return mountain(c, ox, oy, tx, ty);
    case 'T': return tree(c, ox, oy, tx, ty);
    case ',': return flowers(c, ox, oy, tx, ty);
    case '=': return path(c, ox, oy, tx, ty);
    case '~': return ty < 0 ? waterfall(c, ox, oy, tx, ty) : water(c, ox, oy, tx, ty);
    case 'B': return beach(c, ox, oy, tx, ty);
    case 'L': return palm(c, ox, oy, tx, ty);
    case 'W': return ocean(c, ox, oy, tx, ty);
    case 'Q': return pier(c, ox, oy, tx, ty);
    case 'D': return desert(c, ox, oy, tx, ty);
    case 'C': return cactus(c, ox, oy, tx, ty);
    case 'R': return desertRock(c, ox, oy, tx, ty);
    case 'u': return bush(c, ox, oy, tx, ty);
    case 'r': return rock(c, ox, oy, tx, ty);
    case 'l': return lamp(c, ox, oy, tx, ty);
    case 'y': return lily(c, ox, oy, tx, ty);
    case '#': return bridge(c, ox, oy, tx, ty);
    default: return grass(c, ox, oy, tx, ty);
  }
}

/* ---------- Buildings ---------- */

interface ShellOpts {
  roof: string;
  roofDark: string;
  wall: string;
  wallDark: string;
  doorCol: number;
  roofFrac?: number;
}

/** Generic building: shingled roof over a wall with a door and windows. */
function shell(c: Ctx, x: number, y: number, w: number, h: number, o: ShellOpts) {
  const W = w * T;
  const H = h * T;
  const roofH = Math.round(H * (o.roofFrac ?? 0.5));
  rect(c, P.shadow, x + 3, y + H - 1, W - 2, 3);
  // walls
  rect(c, P.outline, x + 1, y + roofH - 1, W - 2, H - roofH + 1);
  rect(c, o.wall, x + 2, y + roofH, W - 4, H - roofH - 1);
  rect(c, o.wallDark, x + 2, y + H - 3, W - 4, 2);
  // roof
  rect(c, P.outline, x, y + 1, W, roofH);
  rect(c, o.roof, x + 1, y + 2, W - 2, roofH - 2);
  for (let ry = y + 5; ry < y + roofH - 3; ry += 4) rect(c, o.roofDark, x + 1, ry, W - 2, 1);
  rect(c, o.roofDark, x + 1, y + roofH - 3, W - 2, 2);
  // windows on every column but the door's
  const wallMid = y + roofH + Math.floor((H - roofH) / 2) - 4;
  for (let col = 0; col < w; col++) {
    if (col === o.doorCol) continue;
    const wx = x + col * T + 4;
    rect(c, P.outline, wx - 1, wallMid - 1, 10, 8);
    rect(c, P.glass, wx, wallMid, 8, 6);
    rect(c, P.glassDark, wx, wallMid + 3, 8, 3);
    rect(c, P.outline, wx + 4, wallMid, 1, 6);
  }
  // door
  const dx = x + o.doorCol * T + 4;
  rect(c, P.outline, dx - 1, y + H - 14, 10, 13);
  rect(c, P.door, dx, y + H - 13, 8, 12);
  rect(c, P.woodDark, dx + 4, y + H - 13, 1, 12);
  px(c, P.yellow, dx + 6, y + H - 7);
  return { W, H, roofH };
}

function school(c: Ctx, x: number, y: number) {
  const { W } = shell(c, x, y, 5, 4, {
    roof: P.roofSlate, roofDark: P.roofSlateDark, wall: P.brick, wallDark: P.brickDark, doorCol: 2, roofFrac: 0.45,
  });
  // bell tower
  const bx = x + W / 2 - 6;
  rect(c, P.outline, bx, y - 9, 12, 13);
  rect(c, P.wall, bx + 1, y - 8, 10, 11);
  rect(c, P.outline, bx + 4, y - 6, 4, 5);
  rect(c, P.yellow, bx + 5, y - 5, 2, 3);
  rect(c, P.outline, bx - 1, y - 12, 14, 4);
  rect(c, P.roofSlate, bx, y - 11, 12, 2);
}

function clinic(c: Ctx, x: number, y: number) {
  const { W, roofH } = shell(c, x, y, 4, 3, {
    roof: P.roofTeal, roofDark: P.roofTealDark, wall: P.white, wallDark: P.wallDark, doorCol: 1,
  });
  // red cross plaque on the roof
  const cx = x + W / 2 - 6;
  const cy = y + Math.floor(roofH / 2) - 6;
  rect(c, P.outline, cx - 1, cy - 1, 14, 14);
  rect(c, P.white, cx, cy, 12, 12);
  rect(c, P.red, cx + 4, cy + 1, 4, 10);
  rect(c, P.red, cx + 1, cy + 4, 10, 4);
}

function townhall(c: Ctx, x: number, y: number) {
  const { W, H, roofH } = shell(c, x, y, 5, 3, {
    roof: P.roofGold, roofDark: P.roofGoldDark, wall: P.wall, wallDark: P.wallDark, doorCol: 2,
  });
  // pillars
  for (const px0 of [15, 31, 47, 63]) {
    rect(c, P.white, x + px0, y + roofH, 2, H - roofH - 3);
    rect(c, P.wallDark, x + px0 + 2, y + roofH, 1, H - roofH - 3);
  }
  // clock and flag
  const mx = x + W / 2;
  ellipse(c, P.outline, mx, y + 10, 5, 5);
  ellipse(c, P.white, mx, y + 10, 4, 4);
  rect(c, P.outline, mx, y + 7, 1, 4);
  rect(c, P.outline, mx, y + 10, 3, 1);
  rect(c, P.outline, x + W - 8, y - 10, 1, 12);
}

function house(c: Ctx, x: number, y: number) {
  // chimney behind roof
  rect(c, P.outline, x + 33, y - 4, 8, 10);
  rect(c, P.brick, x + 34, y - 3, 6, 8);
  shell(c, x, y, 3, 3, {
    roof: P.roofRed, roofDark: P.roofRedDark, wall: P.wall, wallDark: P.wallDark, doorCol: 1,
  });
}

function golf(c: Ctx, x: number, y: number) {
  // putting green, bunker, cup, flag. The footprint stays walkable.
  ellipse(c, P.greenDark, x + 32, y + 30, 30, 24);
  ellipse(c, P.green, x + 32, y + 29, 28, 22);
  for (let i = 0; i < 6; i++) rect(c, P.greenDark, x + 10 + i * 8, y + 14 + (i % 2) * 24, 3, 1);
  ellipse(c, P.sandDark, x + 12, y + 50, 9, 5);
  ellipse(c, P.sand, x + 12, y + 49, 8, 4);
  const fx = x + 2 * T + 8; // flag tile center
  const fy = y + 1 * T + 12;
  ellipse(c, P.outline, fx, fy, 2, 1);
  rect(c, P.outline, fx, fy - 16, 1, 16);
  rect(c, P.white, fx, fy - 16, 1, 15);
  // golf ball
  px(c, P.white, fx - 6, fy + 3);
}

const SIGN = [
  '................',
  '................',
  '.oooooooooooooo.',
  '.owwwwwwwwwwwwo.',
  '.owddddddddddwo.',
  '.owwwwwwwwwwwwo.',
  '.owdddddddwwwwo.',
  '.owwwwwwwwwwwwo.',
  '.oDDDDDDDDDDDDo.',
  '.ooooooppoooooo.',
  '.......pP.......',
  '.......pP.......',
  '.......pP.......',
  '.......pP.......',
  '......sppPs.....',
  '................',
];
const SIGN_PAL = { o: P.outline, w: P.woodLight, d: P.woodDark, D: P.wood, p: P.wood, P: P.woodDark, s: P.shadow };

export function sign(c: Ctx, tx: number, ty: number) {
  sprite(c, SIGN, SIGN_PAL, tx * T, ty * T);
}

function visitor(c: Ctx, x: number, y: number) {
  const { W, H, roofH } = shell(c, x, y, 5, 3, {
    roof: P.leafDark, roofDark: P.outline, wall: P.wood, wallDark: P.woodDark, doorCol: 2,
  });
  // log-cabin wall lines
  for (let ly = y + roofH + 3; ly < y + H - 3; ly += 4) {
    for (let lx = x + 2; lx < x + W - 2; lx += 1) {
      const inWindowOrDoor = (lx - x) % T >= 3 && (lx - x) % T <= 12;
      if (!inWindowOrDoor) px(c, P.woodDark, lx, ly);
    }
  }
  // pine emblem on the roof
  const ex = x + W / 2;
  const ey = y + 4;
  rect(c, P.outline, ex - 8, ey - 1, 16, 14);
  rect(c, P.sand, ex - 7, ey, 14, 12);
  for (let i = 0; i < 4; i++) rect(c, P.leafDark, ex - 1 - i, ey + 2 + i * 2, 2 + i * 2, 2);
  rect(c, P.trunk, ex - 1, ey + 10, 2, 2);
  // flagpole
  rect(c, P.outline, x + 4, y - 12, 1, 14);
}

const HELI = [
  '..oooooooooooooooooooooooooooo....',
  '...............oo.................',
  '...........oooooooooo.............',
  '.........ooggrrrrrrrroo...........',
  '........ogggrrrrrrrrrrro.......oo.',
  '.......ogggrrrrrrrrrrrrooooooooro.',
  '.......oggrrrrrrrrrrrrrrrrrrrrrro.',
  '.......orrrrrrrrrrrrrrRRRooooooRo.',
  '........oRRrrrrrrrrrRRRo......oo..',
  '.........ooRRRRRRRRRRoo...........',
  '...........oooooooooo.............',
  '............o......o..............',
  '.........ooooooooooooooo..........',
];
const HELI_PAL = { o: P.outline, r: P.red, R: P.roofRedDark, g: P.glass };

function helipad(c: Ctx, x: number, y: number) {
  const W = 4 * T;
  const H = 4 * T;
  rect(c, P.outline, x + 1, y + 1, W - 2, H - 2);
  rect(c, P.rockShade, x + 2, y + 2, W - 4, H - 4);
  rect(c, P.rock, x + 3, y + 3, W - 6, H - 6);
  ellipse(c, P.yellow, x + W / 2, y + H / 2, 24, 24);
  ellipse(c, P.rock, x + W / 2, y + H / 2, 21, 21);
  // the H
  rect(c, P.white, x + 22, y + 22, 4, 20);
  rect(c, P.white, x + 38, y + 22, 4, 20);
  rect(c, P.white, x + 22, y + 30, 20, 4);
  // windsock
  rect(c, P.outline, x + W - 6, y - 10, 1, 14);
  // parked helicopter (shadow, then body)
  rect(c, P.shadow, x + 10, y + 46, 30, 3);
  sprite(c, HELI, HELI_PAL, x + 4, y + 34);
}

const NEON = '#7fe8f0';
const STEEL = '#3a4256';
const STEEL_DARK = '#272d3d';

function hightech(c: Ctx, x: number, y: number) {
  const W = 4 * T;
  const H = 4 * T;
  rect(c, P.shadow, x + 4, y + H - 1, W - 4, 3);
  // antenna + dish
  rect(c, P.outline, x + 46, y - 12, 2, 16);
  rect(c, P.roofRedDark, x + 45, y - 14, 4, 3);
  ellipse(c, P.outline, x + 16, y + 1, 6, 3);
  ellipse(c, P.white, x + 16, y + 1, 5, 2);
  // tower body
  rect(c, P.outline, x + 3, y + 3, W - 6, H - 4);
  rect(c, STEEL, x + 4, y + 4, W - 8, H - 6);
  rect(c, STEEL_DARK, x + W / 2, y + 4, W / 2 - 4, H - 6);
  // glass grid
  for (let gy = y + 8; gy < y + H - 20; gy += 7) {
    for (let gx = x + 7; gx < x + W - 9; gx += 9) {
      rect(c, P.glassDark, gx, gy, 7, 5);
      rect(c, P.glass, gx, gy, 7, 2);
    }
  }
  // neon trim
  rect(c, NEON, x + 4, y + 4, W - 8, 1);
  rect(c, NEON, x + 4, y + H - 19, W - 8, 1);
  rect(c, NEON, x + W / 2 - 1, y + 5, 1, H - 24);
  // glass sliding door
  const dx = x + 2 * T + 1;
  rect(c, P.outline, dx - 1, y + H - 16, 16, 15);
  rect(c, P.glassDark, dx, y + H - 15, 14, 13);
  rect(c, P.glass, dx, y + H - 15, 6, 13);
  rect(c, NEON, dx + 6, y + H - 15, 1, 13);
  // side panels
  rect(c, STEEL_DARK, x + 6, y + H - 15, 22, 12);
  for (let i = 0; i < 3; i++) rect(c, NEON, x + 8 + i * 7, y + H - 10, 4, 1);
}

const HELIX_PINK = '#f08ab4';

/** High-tech research lab: steel and glass, a bio-dome, and a glowing DNA helix. */
function lab(c: Ctx, x: number, y: number) {
  const W = 4 * T;
  const H = 3 * T;
  rect(c, P.shadow, x + 4, y + H - 1, W - 4, 3);
  // glass bio-dome
  ellipse(c, P.outline, x + 18, y + 15, 13, 12);
  ellipse(c, P.glassDark, x + 18, y + 15, 12, 11);
  ellipse(c, P.glass, x + 15, y + 12, 7, 6);
  for (let i = -12; i <= 12; i += 6) rect(c, P.outline, x + 18 + i, y + 4 + Math.abs(i) / 2, 1, 12 - Math.abs(i) / 2);
  px(c, P.white, x + 12, y + 8);
  px(c, P.white, x + 13, y + 7);
  // DNA helix sign on a mast
  rect(c, P.outline, x + 41, y - 2, 16, 20);
  rect(c, STEEL_DARK, x + 42, y - 1, 14, 18);
  for (let i = 0; i < 17; i++) {
    const o = Math.round(Math.sin((i / 17) * Math.PI * 2.5) * 4);
    px(c, NEON, x + 49 + o, y + i);
    px(c, HELIX_PINK, x + 49 - o, y + i);
    if (i % 3 === 0) rect(c, P.glassDark, x + 49 - Math.abs(o), y + i, Math.abs(o) * 2, 1);
  }
  // body
  rect(c, P.outline, x + 1, y + 15, W - 2, H - 16);
  rect(c, STEEL, x + 2, y + 16, W - 4, H - 18);
  rect(c, STEEL_DARK, x + W / 2, y + 16, W / 2 - 2, H - 18);
  rect(c, NEON, x + 2, y + 16, W - 4, 1);
  // vents
  for (const vx of [34, 58]) {
    rect(c, P.outline, x + vx - 1, y + 10, 5, 6);
    rect(c, P.rockShade, x + vx, y + 11, 3, 4);
  }
  // long lab window with glowing flasks
  rect(c, P.outline, x + 33, y + 20, 27, 11);
  rect(c, P.glassDark, x + 34, y + 21, 25, 9);
  rect(c, P.glass, x + 34, y + 21, 25, 3);
  for (const fx of [37, 45, 53]) {
    rect(c, P.white, x + fx + 1, y + 23, 1, 3);
    rect(c, fx === 45 ? HELIX_PINK : P.green, x + fx, y + 26, 3, 3);
  }
  rect(c, P.outline, x + 3, y + 20, 10, 11);
  rect(c, P.glassDark, x + 4, y + 21, 8, 9);
  rect(c, P.glass, x + 4, y + 21, 8, 3);
  // neon base strip
  rect(c, NEON, x + 2, y + H - 5, W - 4, 1);
  // glass sliding door
  const dx = x + T + 1;
  rect(c, P.outline, dx - 1, y + H - 16, 16, 15);
  rect(c, P.glassDark, dx, y + H - 15, 14, 13);
  rect(c, P.glass, dx, y + H - 15, 6, 13);
  rect(c, NEON, dx + 6, y + H - 15, 1, 13);
}

const DRAW: Record<BuildingKind, (c: Ctx, x: number, y: number) => void> = {
  school,
  clinic,
  townhall,
  house,
  golf,
  visitor,
  helipad,
  hightech,
  lab,
  signpost: (c, x, y) => sign(c, x / T, y / T),
};

export function drawBuilding(c: Ctx, kind: BuildingKind, tx: number, ty: number) {
  const draw = DRAW[kind];
  if (!draw) {
    console.warn(`Unknown building "${kind}". Known: ${Object.keys(BUILDINGS).join(', ')}`);
    return;
  }
  draw(c, tx * T, ty * T);
}

/* ---------- Avatar (original character) ---------- */

export type Facing = 'down' | 'up' | 'left' | 'right';

// h hair, s skin, e eyes, b shirt, B shirt shade. Rows 0-12; legs and hands are added per frame.
const BODY_DOWN = [
  '................',
  '.....oooooo.....',
  '....ohhhhhho....',
  '...ohhhhhhhho...',
  '...ohhhhhhhho...',
  '...osssssssso...',
  '...oseesseeso...',
  '...osssssssso...',
  '....osssssso....',
  '...obbbbbbbbo...',
  '..obbbbbbbbbbo..',
  '..obBbbbbbbBbo..',
  '...obbbbbbbbo...',
];
const BODY_UP = [
  '................',
  '.....oooooo.....',
  '....ohhhhhho....',
  '...ohhhhhhhho...',
  '...ohhhhhhhho...',
  '...ohhhhhhhho...',
  '...ohhhhhhhho...',
  '...oshhhhhhso...',
  '....osssssso....',
  '...obbbbbbbbo...',
  '..obbbbbbbbbbo..',
  '..obBbbbbbbBbo..',
  '...obbbbbbbbo...',
];
const BODY_SIDE = [
  '................',
  '.....oooooo.....',
  '....ohhhhhhho...',
  '...ohhhhhhhhho..',
  '...ohhhhhhhhho..',
  '...ohhhhsssssso.',
  '...ohhhsssseso..',
  '...ohhssssssso..',
  '....osssssssso..',
  '....obbbbbbbo...',
  '....obbbbbbbo...',
  '....obBbbbbbo...',
  '....obbbbbbbo...',
];
// Legs: rows 13-15. Walk cycle = [stride A, passing, stride B, passing].
const LEGS_FRONT = {
  stand: ['....oppppppo....', '....opp..ppo....', '....okk..kko....'],
  a: ['....oppppppo....', '....opp..oko....', '....okk.........'],
  b: ['....oppppppo....', '....oko..ppo....', '.........kko....'],
};
const LEGS_SIDE = {
  stand: ['....oppppppo....', '......oppo......', '......okkko.....'],
  a: ['....oppppppo....', '....opo..opo....', '...okk....okk...'],
  b: ['....oppppppo....', '.....opo.opo....', '....okk...okk...'],
  pass: ['....oppppppo....', '......oppo......', '......okko......'],
};
const AV_PAL = {
  o: P.outline, h: '#3a2a22', s: '#f0c49a', e: P.outline,
  b: P.roofRed, B: P.roofRedDark, p: P.roofSlateDark, k: P.outline,
};
const SKIN = '#f0c49a';

/**
 * Draw the avatar standing on the tile whose top-left is pixel (x, y).
 * `phase` is 0..3 through the walk cycle, or -1 when standing still.
 */
export function avatar(c: Ctx, x: number, y: number, facing: Facing, phase: number) {
  rect(c, P.shadow, x + 3, y + 14, 10, 2);
  const side = facing === 'left' || facing === 'right';
  const body = facing === 'up' ? BODY_UP : facing === 'down' ? BODY_DOWN : BODY_SIDE;
  let legs: string[];
  if (side) legs = phase === 0 ? LEGS_SIDE.a : phase === 2 ? LEGS_SIDE.b : phase < 0 ? LEGS_SIDE.stand : LEGS_SIDE.pass;
  else legs = phase === 0 ? LEGS_FRONT.a : phase === 2 ? LEGS_FRONT.b : LEGS_FRONT.stand;
  const bob = phase === 1 || phase === 3 ? -1 : 0;
  const flip = facing === 'left';
  const rows = [...body, ...legs].map((r) => (flip ? [...r].reverse().join('') : r));
  // body bobs; feet stay planted
  sprite(c, rows.slice(0, 13), AV_PAL, x, y - 1 + bob);
  sprite(c, rows.slice(13), AV_PAL, x, y + 12);

  // swinging hands
  const hand = (hx: number, hy: number) => {
    const fx = flip ? 14 - hx : hx;
    rect(c, P.outline, x + fx - 1, y + hy - 1 + bob, 4, 4);
    rect(c, SKIN, x + fx, y + hy + bob, 2, 2);
  };
  if (side) {
    hand(phase === 0 ? 9 : phase === 2 ? 4 : 7, 10);
  } else {
    const swing = phase === 0 ? 1 : phase === 2 ? -1 : 0;
    hand(1, 10 + swing);
    hand(13, 10 - swing);
  }
}

/** A little puff of dust when the avatar appears. t runs 0..1. */
export function poof(c: Ctx, x: number, y: number, t: number) {
  const r = 3 + t * 9;
  const cx = x + 8;
  const cy = y + 10;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px0 = Math.round(cx + Math.cos(a) * r);
    const py0 = Math.round(cy + Math.sin(a) * r * 0.6);
    const size = t < 0.6 ? 2 : 1;
    rect(c, P.outline, px0 - 1, py0 - 1, size + 2, size + 2);
    rect(c, P.white, px0, py0, size, size);
  }
}

/* ---------- Animated building details (drawn every frame) ---------- */

/** A small flag rippling in the wind; (x, y) is the top of the pole. */
function flag(c: Ctx, x: number, y: number, w: number, h: number, col: string, t: number) {
  for (let i = 0; i < w; i++) {
    const dy = Math.round(Math.sin(t * 6 - i * 0.9) * 0.8 + (i / w) * 0.8);
    rect(c, col, x + 1 + i, y + dy, 1, h);
    if (i === w - 1 || i % 3 === 2) rect(c, 'rgba(0,0,0,0.15)', x + 1 + i, y + dy, 1, h);
  }
}

export function animateBuilding(c: Ctx, kind: BuildingKind, tx: number, ty: number, t: number) {
  const x = tx * T;
  const y = ty * T;
  switch (kind) {
    case 'townhall':
      flag(c, x + 5 * T - 8, y - 10, 6, 4, P.red, t);
      break;
    case 'visitor':
      flag(c, x + 4, y - 12, 6, 4, P.leaf, t + 1);
      break;
    case 'golf':
      flag(c, x + 2 * T + 8, y + T - 4, 7, 5, P.red, t + 2);
      break;
    case 'helipad': {
      // windsock swings with the breeze
      const sx = x + 4 * T - 6;
      const lift = Math.round(Math.sin(t * 1.3) + 1);
      rect(c, P.red, sx + 1, y - 10 + lift, 3, 3);
      rect(c, P.white, sx + 4, y - 9 + lift * 1.5, 2, 2);
      rect(c, P.red, sx + 6, y - 8 + lift * 2, 2, 2);
      break;
    }
    case 'hightech':
      if (Math.sin(t * 3) > 0.3) {
        rect(c, P.red, x + 45, y - 14, 4, 3);
        c.globalAlpha = 0.35;
        ellipse(c, P.red, x + 47, y - 13, 4, 4);
        c.globalAlpha = 1;
      }
      break;
    case 'lab': {
      // the DNA helix slowly turns
      rect(c, STEEL_DARK, x + 42, y - 1, 14, 18);
      for (let i = 0; i < 17; i++) {
        const o = Math.round(Math.sin((i / 17) * Math.PI * 2.5 + t * 2) * 4);
        const front = Math.cos((i / 17) * Math.PI * 2.5 + t * 2) > 0;
        if (i % 3 === 0) rect(c, P.glassDark, x + 49 - Math.abs(o), y + i, Math.abs(o) * 2, 1);
        px(c, front ? NEON : HELIX_PINK, x + 49 + o, y + i);
        px(c, front ? HELIX_PINK : NEON, x + 49 - o, y + i);
      }
      break;
    }
    case 'house':
      // chimney smoke
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.5 + i / 3) % 1;
        c.globalAlpha = 0.7 * (1 - p);
        const r = 1 + Math.round(p * 3);
        ellipse(c, P.white, x + 37 + Math.round(Math.sin(p * 6 + i) * 2 + p * 6), y - 7 - Math.round(p * 18), r, r);
      }
      c.globalAlpha = 1;
      break;
  }
}

/** Soft pulsing glow around a lamp post's lantern. */
export function lampGlow(c: Ctx, tx: number, ty: number, t: number) {
  c.globalAlpha = 0.16 + Math.sin(t * 2 + tx) * 0.05;
  ellipse(c, P.yellow, tx * T + 8, ty * T + 3, 7, 6);
  c.globalAlpha = 1;
}
