# UltraBlur

Standalone JavaScript implementation of Plexamp's UltraBlur gradient effect.

## What is this?

Reverse-engineered from Plexamp's decompiled React Native bundle. Replicates the full UltraBlur pipeline:

1. **API Integration** — Fetch colors from Plex server (`/services/ultrablur/colors`)
2. **Color Algorithm** — Process palette into 4 gradient corner colors (HSL-based group selection, contrast enforcement)
3. **SVG Renderer** — Render radial (4-corner ellipse) or linear (top-to-bottom) gradient overlays

## Usage

```javascript
import UltraBlur from './ultrablur.js';

const ub = new UltraBlur({
  host: 'http://localhost:32400',
  token: 'your-plex-token'
});

// Fetch from server
const colors = await ub.getColors('/library/metadata/12345/art/1234567890');

// Or process local palette
const colors = ub.processColors(['#8B4513', '#D2691E', '#CD853F', '#DEB887', ...]);

// Render SVG
const svg = ub.renderGradient(colors, { mode: 'radial', opacity: 0.7 });
```

## API Endpoints

- `GET /services/ultrablur/colors?url={artPath}` — Returns 4 corner colors (topLeft, topRight, bottomRight, bottomLeft)
- `GET /services/ultrablur/image?url={artPath}&topLeft={color}&...` — Returns server-side rendered blurred image

**Auth:** Standard Plex token auth (X-Plex-Token) — NOT Plex Pass gated.

## Algorithm

### pickBestCircularGradientColors (radial mode)

1. Pad palette to 20 colors with `#ddd`
2. Split into 4 groups of 5
3. `dropBoringColorsInStages` each group (4-stage sat/lum filtering)
4. Adjust lightness: sat > 80 → 30, else → 33
5. Ensure contrast: if `percentageDifferent < 15` → `stretchColorPair` with threshold 20
6. Return `[topLeft, topRight, bottomRight, bottomLeft]`

### pickBestGradientColors (linear mode)

1. Find most saturated color as anchor
2. Find most hue-distant color
3. Darken if lightness > 20
4. Ensure contrast: if too similar → lighten/darken by 0.75
5. Return `[top, bottom]`

## Run Tests

```bash
node test.js
```

## Generate Preview

```bash
node example.js
# Opens output.html in browser
```

## License

MIT
