import type { BuildingKind } from './world/map';

export interface Section {
  heading?: string;
  text?: string;
  items?: string[];
}

export interface Link {
  label: string;
  href: string;
}

export interface Landmark {
  /** Unique id, also used for the URL hash (#academic). */
  id: string;
  /** Short text on the wooden sign. */
  label: string;
  /** Which sprite to draw. See BUILDINGS in world/map.ts. */
  building: BuildingKind;
  /** Top-left tile of the building on the map grid. */
  x: number;
  y: number;
  /** Tile of the wooden sign. Omit for a signpost (it is its own sign). */
  sign?: { x: number; y: number };
  title: string;
  sections: Section[];
  links?: Link[];
}

export interface Content {
  site: { name: string; tagline: string };
  landmarks: Landmark[];
}
