# Itinera brand assets

Production files live in `frontend/public/brand/` (copies in `svg/`). They are built from the Nano Banana originals in `source/` (concept and proportions; `wordmark-trace.svg` is kept for reference only), with exact geometry and the design-system colours.

| File | Use |
|---|---|
| `itinera-wordmark.svg` | Default logo on light surfaces (header, emails, docs) |
| `itinera-wordmark-on-dark.svg` | Dark theme (`#F8FAFC` letters, `#FB923C` route) |
| `itinera-wordmark-white.svg` | On the navy hero or photos |
| `itinera-wordmark-mono.svg` | One colour: print, stamps, watermarks |
| `itinera-mark*.svg` | Symbol alone, 64 px and up (same four variants) |
| `itinera-icon.svg` | Favicon; simplified for 16–48 px and switches with the browser's light/dark theme |
| `favicon.ico`, `icon-16/32/48.png` | Legacy favicons |
| `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png` | Home-screen and PWA icons on a white tile |

## Geometry

- **Wordmark:** letters drawn from Figtree 700 (SIL OFL, `source/figtree-OFL.txt`) with +3.5% tracking, every corner softened by about 10% of the stem width, and open counters in "e" and "a". The "i" dots are replaced by the route: a solid dot (0.67 × stem), a ring (outer 0.745 × stem, stroke 0.30 × stem), and a dashed arc centred between them (7 dashes, round caps). Proportions come from the approved Nano Banana original.
- **Symbol:** follows the approved Nano Banana symbol. Stem 275 × 738 (rx 40); hollow ring r 156.5, stroke 68 (transparent centre), on the stem axis. The dashed route lies on the circle fitted to the original's dashes (centre 985.8, 1073.2; r 474.3): it starts hidden behind the stem, shows a short stub at the stem's left edge (a third of a dash), runs seven full dashes up the left, and ends with a longer stub (three quarters of a dash) that joins the ring's left side and stops inside the ring band. Dash and gap lengths are solved so both ends land exactly. The 16–48 px favicon uses the same path with four heavier dashes.
- **Colours:** navy `#1E3A8A`, orange `#EA580C` (design tokens `--primary`, `--accent`).

## Rules

- Minimum size: wordmark 96 px wide; full symbol 64 px; below that use `itinera-icon.svg`.
- Clear space: the height of the ring on every side.
- Never recolour the letters orange, stretch, add effects, or rotate the arc.
- The route arc may animate (draw in with `stroke-dashoffset`), respecting `prefers-reduced-motion`.

## Regenerate

```
python docs/brand/scripts/build_symbol.py docs/brand/svg frontend/public/brand
python docs/brand/scripts/build_wordmark.py docs/brand/source/figtree-latin-700-normal.woff2 docs/brand/svg frontend/public/brand
cd frontend && node ../docs/brand/scripts/raster.cjs public/brand
```

Needs Python with `fonttools`, `brotli` and `shapely` (`pip install fonttools brotli shapely`).
