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

- Walk with arrow keys / WASD, or click/tap the ground. Walking into a door (or the
  flag / helicopter) opens that building's page; bumping a sign reads it.
- Clicking a building walks the avatar there and goes in. Keyboard users can Tab to a
  building and press Enter to open it right away. Esc closes a page.
- On phones the valley is zoomed in and the camera follows the avatar; drag to look around.
- "List view" (top right) shows everything as a plain page. `/#academic` links straight
  to a building's page.
- Text in `[square brackets]` is highlighted as a placeholder still to be written.

## Edit content

All text lives in `src/content.json`. Each landmark looks like:

```json
{
  "id": "academic",            // unique, lowercase
  "label": "Academic",         // text on the wooden sign
  "building": "school",        // school | clinic | townhall | house | visitor | chalet | hightech | lab | golf | helipad | signpost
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
