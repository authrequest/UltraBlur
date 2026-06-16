/**
 * UltraBlur Example Usage
 * 
 * Demonstrates fetching colors from a Plex server and rendering the gradient.
 * 
 * Usage:
 *   1. Set your Plex server URL and token below
 *   2. Run: node example.js
 *   3. Open output.html in a browser to see the gradient
 */

import { UltraBlur, pickBestCircularGradientColors } from './ultrablur.js';
import { writeFileSync } from 'fs';
import { join } from 'path';

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION - Update these values for your Plex server
// ═══════════════════════════════════════════════════════════════════════════════

const PLEX_HOST = 'http://localhost:32400';  // Your Plex server URL
const PLEX_TOKEN = 'YOUR_PLEX_TOKEN_HERE';   // Your Plex authentication token

// Example art URL - this is the path to library artwork
// Format: /library/metadata/{id}/art/{timestamp}
// You can find these in your Plex server's metadata
const ART_URL = '/library/metadata/217745/art/1718931408';

// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Example 1: Use the color algorithm directly with sample palette
 */
function exampleLocalProcessing() {
  console.log('Example 1: Local color processing');
  
  // Sample palette - in real use, this would come from your media
  const palette = [
    '#8B4513', '#D2691E', '#CD853F', '#DEB887', '#F5DEB3',
    '#FFA500', '#FF8C00', '#FF7F50', '#FF6347', '#FF4500',
    '#2E8B57', '#3CB371', '#66CDAA', '#8FBC8F', '#90EE90',
    '#4682B4', '#5F9EA0', '#7B68EE', '#6A5ACD', '#483D8B'
  ];
  
  const colors = pickBestCircularGradientColors(palette);
  console.log('Processed colors:', colors);
  
  return colors;
}

/**
 * Example 2: Fetch colors from Plex server
 */
async function exampleFetchFromServer() {
  console.log('\nExample 2: Fetch colors from Plex server');
  
  const ultrablur = new UltraBlur({
    host: PLEX_HOST,
    token: PLEX_TOKEN,
    product: 'UltraBlur Example',
    version: '1.0.0'
  });
  
  try {
    const colors = await ultrablur.getColors(ART_URL);
    console.log('Server colors:', colors);
    return [colors.topLeft, colors.topRight, colors.bottomRight, colors.bottomLeft];
  } catch (error) {
    console.error('Failed to fetch from server:', error.message);
    console.log('Using local palette instead...');
    return exampleLocalProcessing();
  }
}

/**
 * Generate HTML with the gradient
 */
function generateHTML(colors, mode = 'radial') {
  const ultrablur = new UltraBlur();
  const svg = ultrablur.renderGradient(colors, {
    mode,
    opacity: 0.7,
    width: 800,
    height: 600
  });
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>UltraBlur Gradient Example</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #1a1a1a;
      color: #fff;
      padding: 20px;
    }
    h1 { margin-bottom: 20px; }
    .container {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
    }
    .gradient-box {
      border: 1px solid #333;
      border-radius: 8px;
      overflow: hidden;
    }
    .gradient-box h3 {
      padding: 10px;
      background: #222;
      font-size: 14px;
    }
    .colors {
      padding: 10px;
      background: #222;
      font-family: monospace;
      font-size: 12px;
    }
    .color-swatch {
      display: inline-block;
      width: 20px;
      height: 20px;
      border: 1px solid #555;
      margin-right: 5px;
      vertical-align: middle;
    }
  </style>
</head>
<body>
  <h1>UltraBlur Gradient Examples</h1>
  
  <div class="container">
    <div class="gradient-box">
      <h3>Radial Mode (Default)</h3>
      ${svg}
      <div class="colors">
        ${colors.map((c, i) => `<span class="color-swatch" style="background:${c}"></span>${c}`).join('<br>')}
      </div>
    </div>
    
    <div class="gradient-box">
      <h3>Linear Mode</h3>
      ${ultrablur.renderGradient(colors, { mode: 'linear', opacity: 0.7, width: 800, height: 600 })}
      <div class="colors">
        Top: <span class="color-swatch" style="background:${colors[0]}"></span>${colors[0]}<br>
        Bottom: <span class="color-swatch" style="background:${colors[2]}"></span>${colors[2]}
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Main function
 */
async function main() {
  console.log('UltraBlur Example\n');
  
  // Get colors (either from server or local processing)
  const colors = await exampleFetchFromServer();
  
  // Generate HTML
  const html = generateHTML(colors, 'radial');
  
  // Write to file
  const outputPath = join(process.cwd(), 'output.html');
  writeFileSync(outputPath, html, 'utf-8');
  console.log(`\nGenerated: ${outputPath}`);
  console.log('Open this file in a browser to see the gradient.');
}

// Run the example
main().catch(console.error);
