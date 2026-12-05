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
      px(c, hash(tx * 3 + i, ty, dx + dy * 7) > 0.35 ? P.grass : P.grassDark, x, y);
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

export function drawTile(c: Ctx, tx: number, ty: number) {
  const ox = tx * T;
  const oy = ty * T;
  switch (tileAt(tx, ty)) {
    case 'M': return mountain(c, ox, oy, tx, ty);
    case 'T': return tree(c, ox, oy, tx, ty);
    case ',': return flowers(c, ox, oy, tx, ty);
    case '=': return path(c, ox, oy, tx, ty);
    case '~': return ty <= 1 ? waterfall(c, ox, oy, tx, ty) : water(c, ox, oy, tx, ty);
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

const DRAW: Record<BuildingKind, (c: Ctx, x: number, y: number) => void> = {
  school,
  clinic,
  townhall,
  house,
  golf,
  visitor,
  helipad,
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

// h hair, s skin, e eyes, b shirt, B shirt shade, p pants, k shoes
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
  '..osbbbbbbbbso..',
  '..osbBbbbbBbso..',
  '...obbbbbbbbo...',
  '....oppppppo....',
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
  '..osbbbbbbbbso..',
  '..osbBbbbbBbso..',
  '...obbbbbbbbo...',
  '....oppppppo....',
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
  '....obbsbbbbo...',
  '....obBsBbbbo...',
  '....obbbbbbbo...',
  '....oppppppo....',
];
const LEGS = [
  ['....op.oo.po....', '....ok....ko....'], // standing
  ['....op..o.po....', '....ok....oo....'], // step A
  ['....op.o..po....', '....oo....ko....'], // step B
];
const AV_PAL = {
  o: P.outline, h: '#3a2a22', s: '#f0c49a', e: P.outline,
  b: P.roofRed, B: P.roofRedDark, p: P.roofSlateDark, k: P.outline,
};

/** Draw the avatar with its feet at the bottom of the tile at pixel (x, y). */
export function avatar(c: Ctx, x: number, y: number, facing: Facing, frame: number) {
  rect(c, P.shadow, x + 3, y + 14, 10, 2);
  const body = facing === 'up' ? BODY_UP : facing === 'down' ? BODY_DOWN : BODY_SIDE;
  const legs = LEGS[frame % 3];
  const rows = [...body, ...legs];
  if (facing === 'left') {
    sprite(c, rows.map((r) => [...r].reverse().join('')), AV_PAL, x, y - 1);
  } else {
    sprite(c, rows, AV_PAL, x, y - 1);
  }
}
