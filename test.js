/**
 * UltraBlur Test Suite
 * 
 * Tests the color algorithm and SVG rendering.
 */

import { 
  Color,
  percentageDifferent,
  lum,
  sat,
  pickBestCircularGradientColors,
  pickBestGradientColors,
  UltraBlur 
} from './ultrablur.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
    console.log(`✓ ${message}`);
  } else {
    failed++;
    console.log(`✗ ${message}`);
  }
}

function assertArrayLength(arr, length, name) {
  assert(Array.isArray(arr) && arr.length === length, `${name} should have ${length} elements`);
}

function assertHexColor(color, name) {
  assert(/^#[0-9A-Fa-f]{6}$/.test(color), `${name} should be a valid hex color: ${color}`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// Tests
// ═══════════════════════════════════════════════════════════════════════════════

console.log('UltraBlur Test Suite\n');

// Test Color class
console.log('Color class:');
const red = new Color('#FF0000');
assert(red.hex() === '#ff0000', 'Red color hex');
assert(red.red() === 255, 'Red channel');
assert(red.green() === 0, 'Green channel');
assert(red.blue() === 0, 'Blue channel');
assert(red.saturationl() === 100, 'Red saturation');
assert(red.lightness() === 50, 'Red lightness');
assert(red.hue() === 0, 'Red hue');

const green = new Color('#00FF00');
assert(green.hex() === '#00ff00', 'Green color hex');
assert(green.saturationl() === 100, 'Green saturation');
assert(green.lightness() === 50, 'Green lightness');
assert(green.hue() === 120, 'Green hue');

const blue = new Color('#0000FF');
assert(blue.hex() === '#0000ff', 'Blue color hex');
assert(blue.saturationl() === 100, 'Blue saturation');
assert(blue.lightness() === 50, 'Blue lightness');
assert(blue.hue() === 240, 'Blue hue');

// Test lightness setter
const adjusted = red.lightness(30);
assert(adjusted.lightness() === 30, 'Lightness adjustment');
assert(adjusted.hex() !== red.hex(), 'Color changed after lightness adjustment');

// Test percentageDifferent
console.log('\npercentageDifferent:');
const diff1 = percentageDifferent(red, green);
assert(diff1 > 0, 'Different colors have positive difference');

const diff2 = percentageDifferent(red, red);
assert(diff2 === 0, 'Same color has zero difference');

// Test lum
console.log('\nlum:');
const lumWhite = lum(new Color('#FFFFFF'));
assert(lumWhite === 100, 'White has max luminance');

const lumBlack = lum(new Color('#000000'));
assert(lumBlack === 0, 'Black has min luminance');

// Test sat
console.log('\nsat:');
const satRed = sat(new Color('#FF0000'));
assert(satRed === 100, 'Pure red has 100% saturation');

const satGray = sat(new Color('#808080'));
assert(satGray === 0, 'Gray has 0% saturation');

// Test pickBestCircularGradientColors
console.log('\npickBestCircularGradientColors:');
const palette = [
  '#8B4513', '#D2691E', '#CD853F', '#DEB887', '#F5DEB3',
  '#FFA500', '#FF8C00', '#FF7F50', '#FF6347', '#FF4500',
  '#2E8B57', '#3CB371', '#66CDAA', '#8FBC8F', '#90EE90',
  '#4682B4', '#5F9EA0', '#7B68EE', '#6A5ACD', '#483D8B'
];

const colors = pickBestCircularGradientColors(palette);
assertArrayLength(colors, 4, 'Result');
colors.forEach((c, i) => assertHexColor(c, `Color ${i}`));

// Test with short palette (should pad)
const shortPalette = ['#FF0000', '#00FF00'];
const paddedColors = pickBestCircularGradientColors(shortPalette);
assertArrayLength(paddedColors, 4, 'Padded result');

// Test with null
const nullResult = pickBestCircularGradientColors(null);
assert(nullResult === null, 'Null palette returns null');

// Test pickBestGradientColors
console.log('\npickBestGradientColors:');
const linearColors = pickBestGradientColors(palette);
assertArrayLength(linearColors, 2, 'Linear result');
linearColors.forEach((c, i) => assertHexColor(c, `Linear color ${i}`));

// Test UltraBlur class
console.log('\nUltraBlur class:');
const ultrablur = new UltraBlur({
  host: 'http://localhost:32400',
  token: 'test-token'
});

assert(ultrablur.host === 'http://localhost:32400', 'Host set correctly');
assert(ultrablur.token === 'test-token', 'Token set correctly');

// Test SVG rendering
console.log('\nSVG Rendering:');
const svg = ultrablur.renderGradient(colors, { mode: 'radial', width: 800, height: 600 });
assert(svg.includes('<svg'), 'SVG contains opening tag');
assert(svg.includes('viewBox="0 0 100 100"'), 'SVG has correct viewBox');
assert(svg.includes('radialGradient'), 'SVG contains radial gradients');
assert(svg.includes('ellipse'), 'SVG contains ellipses');

const linearSvg = ultrablur.renderGradient(colors, { mode: 'linear', width: 800, height: 600 });
assert(linearSvg.includes('linearGradient'), 'Linear SVG contains linear gradient');

// Summary
console.log('\n' + '='.repeat(50));
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log('='.repeat(50));

process.exit(failed > 0 ? 1 : 0);
