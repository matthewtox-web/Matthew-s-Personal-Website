/**
 * The overworld, one character per 16x16 tile.
 *
 *   M  mountain      T  tree         .  grass      ,  flowers
 *   =  dirt path     ~  river        #  bridge
 *
 * Buildings are NOT drawn here: they come from content.json (building, x, y)
 * and sit on top of grass. To add a landmark, pick an empty grass area, add an
 * entry to content.json, and (optionally) draw a path to its door below.
 */
export const TILE = 16;

export const MAP_ROWS: string[] = [
  // 0         1         2
  // 0123456789012345678901234567
  'MMMMMMMMMMMMMMMMMMM~~MMMMMMM', // 0
  'MMMMMMMMMMMMMMMMMMM~~MMMMMMM', // 1
  'MM..T.....T.....T..~~..T..MM', // 2
  'MM.........,.......~~.....MM', // 3
  'MM............T....~~.....MM', // 4
  'MM.................~~.....MM', // 5
  'MM,................~~.....MM', // 6
  'MM.................~~..=..MM', // 7
  'MM...=....=.........~~.=..MM', // 8
  'MM...===============##==..MM', // 9
  'MMT...........=.....~~....MM', // 10
  'MM.,..........=.....~~..T.MM', // 11
  'MM............=.....~~....MM', // 12
  'MM............=.....~~....MM', // 13
  'MM............=....~~.....MM', // 14
  'MM..=.........=....~~.....MM', // 15
  'MM..==============.~~.....MM', // 16
  'MMT...........=...T~~.T...MM', // 17
  'MMTT.T....T...=...T~~T.T.TMM', // 18
  'MMTTTTTTTTTTTT=TTTT~~TTTTTMM', // 19
];

export const MAP_W = MAP_ROWS[0].length;
export const MAP_H = MAP_ROWS.length;

if (import.meta.env.DEV) {
  MAP_ROWS.forEach((r, i) => {
    if (r.length !== MAP_W) console.warn(`map row ${i} has ${r.length} tiles, expected ${MAP_W}`);
  });
}

/** Tile at (x, y). Off-map coordinates clamp to the nearest edge tile. */
export function tileAt(x: number, y: number): string {
  const cy = Math.max(0, Math.min(MAP_H - 1, y));
  const cx = Math.max(0, Math.min(MAP_W - 1, x));
  return MAP_ROWS[cy][cx];
}

/** Footprints in tiles. `door` is relative to the building's top-left. */
export const BUILDINGS = {
  school: { w: 5, h: 4, door: { x: 2, y: 3 } },
  clinic: { w: 4, h: 3, door: { x: 1, y: 2 } },
  townhall: { w: 5, h: 3, door: { x: 2, y: 2 } },
  house: { w: 3, h: 3, door: { x: 1, y: 2 } },
  golf: { w: 4, h: 4, door: { x: 2, y: 1 } }, // "door" = the flag
  signpost: { w: 1, h: 1, door: { x: 0, y: 0 } },
} as const;

export type BuildingKind = keyof typeof BUILDINGS;

/** Open grass reserved for future buildings (tile rects). */
export const FUTURE_LOTS = [
  { x: 15, y: 5, w: 3, h: 3, note: 'Lot A: north of the road, by the river' },
  { x: 15, y: 12, w: 4, h: 3, note: 'Lot B: east of the main path, on the lower road' },
  { x: 22, y: 12, w: 4, h: 4, note: 'Lot C: across the river' },
];
