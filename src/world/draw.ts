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
const isSnow = (ch: string) => 'SPkO'.includes(ch);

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
      const snowy = isSnow(tileAt(tx + dx, ty + dy));
      const light = hash(tx * 3 + i, ty, dx + dy * 7) > 0.35;
      px(c, snowy ? (light ? P.snow : P.snowShade) : light ? P.grass : P.grassDark, x, y);
    }
  }
}

const isWater = (ch: string) => ch === '~' || ch === '#';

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
    if (isWater(tileAt(tx + dx, ty + dy))) continue;
    rect(c, P.bank, x, y, w, h);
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
  sprite(c, TREE.slice(0, TREE_CANOPY_ROWS), TREE_PAL, ox + sway, oy);
}

export function snow(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  rect(c, P.snow, ox, oy, T, T);
  for (let i = 0; i < 4; i++) {
    const x = ox + 1 + Math.floor(hash(tx, ty, i + 100) * 12);
    const y = oy + 1 + Math.floor(hash(tx, ty, i + 110) * 14);
    if (i < 3) rect(c, P.snowShade, x, y, 3, 1);
    else px(c, P.white, x, y);
  }
}

/** Evergreen with snow on its boughs. */
export function pine(c: Ctx, ox: number, oy: number, tx: number, ty: number, sway = 0) {
  snow(c, ox, oy, tx, ty);
  rect(c, P.snowShade, ox + 3, oy + 14, 10, 2);
  rect(c, P.outline, ox + 6, oy + 11, 4, 4);
  rect(c, P.trunk, ox + 7, oy + 11, 2, 4);
  const tiers: [number, number, number][] = [[0, 5, 3], [3, 9, 5], [6, 13, 7]];
  for (const [t, b, hw] of tiers) {
    for (let y = t; y <= b; y++) {
      const w = Math.round(((y - t) / (b - t)) * hw);
      const shift = y < 7 ? sway : 0;
      for (let x = -w; x <= w; x++) {
        let col: string = x > 0 ? P.leafDark : P.leaf;
        if (Math.abs(x) === w || y === b) col = P.outline;
        else if (y - t < 2 || (x === -w + 1 && y < b - 1)) col = P.snow;
        px(c, col, ox + 8 + x + shift, oy + y);
      }
    }
  }
}

function skiTracks(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  snow(c, ox, oy, tx, ty);
  for (let i = 0; i < T; i++) {
    const x = Math.round(5 + 3 * Math.sin((i / T) * Math.PI * 2 + tx));
    px(c, P.snowShade, ox + x, oy + i);
    px(c, P.snowShade, ox + x + 3, oy + i);
  }
}

function snowman(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  snow(c, ox, oy, tx, ty);
  rect(c, P.snowShade, ox + 3, oy + 14, 10, 2);
  ellipse(c, P.outline, ox + 8, oy + 10, 5, 5);
  ellipse(c, P.white, ox + 8, oy + 10, 4, 4);
  ellipse(c, P.outline, ox + 8, oy + 4, 4, 3);
  ellipse(c, P.white, ox + 8, oy + 4, 3, 2);
  px(c, P.outline, ox + 7, oy + 4);
  px(c, P.outline, ox + 9, oy + 4);
  rect(c, P.roofGold, ox + 8, oy + 5, 2, 1); // carrot
  rect(c, P.red, ox + 5, oy + 7, 6, 1); // scarf
  rect(c, P.outline, ox + 5, oy, 6, 2); // hat
  rect(c, P.woodDark, ox + 1, oy + 8, 3, 1); // twig arms
  rect(c, P.woodDark, ox + 12, oy + 8, 3, 1);
}

/** Grass where the snowfield thins out. */
function snowEdge(c: Ctx, ox: number, oy: number, tx: number, ty: number) {
  grass(c, ox, oy, tx, ty);
  for (let x = 0; x < T; x++) {
    const h = 3 + Math.floor(hash(tx * T + x, ty, 120) * 3) + (x % 5 === 0 ? 2 : 0);
    rect(c, P.snow, ox + x, oy, 1, h);
    px(c, P.snowShade, ox + x, oy + h);
  }
  for (let i = 0; i < 2; i++) {
    const x = ox + 2 + Math.floor(hash(tx, ty, i + 130) * 10);
    const y = oy + 9 + Math.floor(hash(tx, ty, i + 140) * 4);
    rect(c, P.snow, x, y, 3, 2);
  }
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
    case 'S': return snow(c, ox, oy, tx, ty);
    case 'P': return pine(c, ox, oy, tx, ty);
    case 'k': return skiTracks(c, ox, oy, tx, ty);
    case 'O': return snowman(c, ox, oy, tx, ty);
    case 's': return snowEdge(c, ox, oy, tx, ty);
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
  rect(c, P.red, x + W - 7, y - 10, 6, 4);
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
  rect(c, P.red, fx + 1, fy - 16, 7, 5);
  rect(c, P.roofRedDark, fx + 1, fy - 12, 7, 1);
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
  rect(c, P.leaf, x + 5, y - 12, 6, 4);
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
  rect(c, P.red, x + W - 5, y - 10, 3, 3);
  rect(c, P.white, x + W - 2, y - 10, 2, 2);
  // parked helicopter (shadow, then body)
  rect(c, P.shadow, x + 10, y + 46, 30, 3);
  sprite(c, HELI, HELI_PAL, x + 4, y + 34);
}

function chalet(c: Ctx, x: number, y: number) {
  // chimney with a puff of smoke
  rect(c, P.outline, x + 44, y - 6, 8, 12);
  rect(c, P.brick, x + 45, y - 5, 6, 10);
  rect(c, P.snow, x + 44, y - 7, 8, 2);
  ellipse(c, P.snowShade, x + 50, y - 12, 3, 2);
  ellipse(c, P.white, x + 54, y - 16, 2, 2);
  const { W, roofH } = shell(c, x, y, 4, 3, {
    roof: P.snow, roofDark: P.snowShade, wall: P.wood, wallDark: P.woodDark, doorCol: 1,
  });
  // log lines
  for (let ly = y + roofH + 3; ly < y + 45; ly += 4) {
    for (let lx = x + 2; lx < x + W - 2; lx++) {
      const gap = (lx - x) % T >= 3 && (lx - x) % T <= 12;
      if (!gap) px(c, P.woodDark, lx, ly);
    }
  }
  // warm lit windows
  for (const col of [0, 2, 3]) rect(c, P.yellow, x + col * T + 4, y + roofH + Math.floor((48 - roofH) / 2) - 4, 8, 3);
  // icicles under the eave
  for (let ix = x + 3; ix < x + W - 3; ix += 5) rect(c, P.glass, ix, y + roofH, 1, 2 + (ix % 3));
  // skis leaning by the door
  rect(c, P.outline, x + 29, y + 30, 6, 17);
  rect(c, P.red, x + 30, y + 31, 2, 15);
  rect(c, P.roofSlate, x + 33, y + 31, 1, 15);
  rect(c, P.yellow, x + 32, y + 31, 1, 15);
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
  rect(c, P.red, x + 45, y - 14, 4, 3);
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
  chalet,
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
