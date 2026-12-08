# Matthew To: personal site

A personal website set in an original top-down pixel-art valley. Every tile and
sprite is drawn in code (`src/world/draw.ts`), so there are no third-party art assets.
Headings use [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans)
(SIL Open Font License), self-hosted via `@fontsource/pixelify-sans`.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173  (add ?debug for a tile grid + empty lots)
npm run build      # static output in dist/ (Vercel auto-detects Vite)
```

## How it works

- Click/tap a building to open its page; when it closes, the avatar appears outside it.
- Or walk with arrow keys / WASD (or click the ground). Walking into a door, the flag, or
  the helicopter opens that page; bumping a sign reads it. Esc closes a page.
- The valley has a landscape on each side: mountains (north), forest (west), beach and
  ocean (south), desert (east). Ambient life lives in `src/world/life.ts`; it pauses for
  visitors who prefer reduced motion.
- On phones the valley is zoomed in and the camera follows the avatar; drag to look around.
- "List view" (top right) shows everything as a plain page. `/#academic` links straight
  to a building's page.
- In text, `[label](https://…)` makes a link; any other `[square brackets]` are highlighted as a placeholder still to be written.

## Edit content

All text lives in `src/content.json`. Each landmark looks like:

```json
{
  "id": "academic",            // unique, lowercase
  "label": "Academic",         // text on the wooden sign
  "building": "school",        // school | clinic | townhall | house | visitor | hightech | lab | golf | helipad | signpost
  "x": 3, "y": 4,              // top-left tile on the map
  "sign": { "x": 6, "y": 8 },  // tile for the wooden sign
  "title": "Academic",
  "sections": [{ "heading": "…", "text": "…", "items": ["…"] }],
  "links": [{ "label": "…", "href": "…" }]
}
```

### Adding a landmark

1. Open `/?debug` to see tile coordinates and the reserved empty lots (Lots A, B, C).
2. Add an entry to `content.json` with `x`/`y` inside a lot.
3. Optional: draw a path to its door by changing `.` to `=` in `MAP_ROWS`
   (`src/world/map.ts`).
