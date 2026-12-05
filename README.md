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

## Edit content

All text lives in `src/content.json`. Each landmark looks like:

```json
{
  "id": "academic",            // unique, lowercase
  "label": "Academic",         // text on the wooden sign
  "building": "school",        // school | clinic | townhall | house | golf | signpost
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
