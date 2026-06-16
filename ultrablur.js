/**
 * UltraBlur - Standalone implementation of Plexamp's UltraBlur effect
 * 
 * Fetches colors from Plex server API and renders SVG gradient overlays.
 * Based on reverse engineering of plexamp.js bytecode (line 960296).
 * 
 * Usage:
 *   const ultrablur = new UltraBlur({
 *     host: 'http://localhost:32400',
 *     token: 'your-plex-token'
 *   });
 *   
 *   const colors = await ultrablur.getColors('/library/metadata/12345/art/1234567890');
 *   const svg = ultrablur.renderGradient(colors, { mode: 'radial', opacity: 0.7 });
 */

/**
 * Color class - mimics the color library used in plexamp.js
 * Supports HSL color model with methods for manipulation
 */
class Color {
  constructor(hex) {
    this._hex = hex.toLowerCase();
    this._hsl = this._hexToHSL(this._hex);
  }
  
  _hexToHSL(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return { h: 0, s: 0, l: 50 };
    
    let r = parseInt(result[1], 16) / 255;
    let g = parseInt(result[2], 16) / 255;
    let b = parseInt(result[3], 16) / 255;
    
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    
    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  }
  
  _hslToHex(h, s, l) {
    h /= 360;
    s /= 100;
    l /= 100;
    
    let r, g, b;
    
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }
    
    const toHex = x => {
      const hex = Math.round(x * 255).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    };
    
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  
  // Get hex string
  hex() {
    return this._hex;
  }
  
  // Get/set lightness (0-100)
  lightness(value) {
    if (value === undefined) {
      return this._hsl.l;
    }
    // Return new Color with adjusted lightness
    const newHex = this._hslToHex(this._hsl.h, this._hsl.s, value);
    return new Color(newHex);
  }
  
  // Get saturation (HSL)
  saturationl() {
    return this._hsl.s;
  }
  
  // Get hue (0-360)
  hue() {
    return this._hsl.h;
  }
  
  // Get RGB values (0-255)
  red() {
    return parseInt(this._hex.slice(1, 3), 16);
  }
  
  green() {
    return parseInt(this._hex.slice(3, 5), 16);
  }
  
  blue() {
    return parseInt(this._hex.slice(5, 7), 16);
  }
  
  // Get RGB array
  rgb() {
    return {
      array: () => [this.red(), this.green(), this.blue()]
    };
  }
  
  // Get HSV saturation (0-100)
  saturationv() {
    const r = this.red() / 255;
    const g = this.green() / 255;
    const b = this.blue() / 255;
    
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    
    if (max === 0) return 0;
    return ((max - min) / max) * 100;
  }
  
  // Darken by amount (0-1)
  darken(amount) {
    const l = this._hsl.l;
    const newL = l - l * amount;
    const newHex = this._hslToHex(this._hsl.h, this._hsl.s, newL);
    return new Color(newHex);
  }
  
  // Lighten by amount (0-1)
  lighten(amount) {
    const l = this._hsl.l;
    const newL = l + l * amount;
    const newHex = this._hslToHex(this._hsl.h, this._hsl.s, newL);
    return new Color(newHex);
  }
}

/**
 * Calculate percentage difference between two colors
 * Reverse engineered from plexamp.js line 470654
 * 
 * @param {Color} color1
 * @param {Color} color2
 * @returns {number} Percentage difference (0-100)
 */
function percentageDifferent(color1, color2) {
  const rgb1 = color1.rgb().array();
  const rgb2 = color2.rgb().array();
  
  const diffs = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    diffs[i] = Math.abs(rgb1[i] - rgb2[i]) / 255;
  }
  
  const avgDiff = diffs.reduce((sum, d) => sum + d, 0) / 3;
  return avgDiff * 100;
}

/**
 * Calculate luminance of a color
 * Reverse engineered from plexamp.js line 470700
 * 
 * @param {Color} color
 * @returns {number} Luminance value (0-100)
 */
function lum(color) {
  const r = color.red() / 255 * 100;
  const g = color.green() / 255 * 100;
  const b = color.blue() / 255 * 100;
  return Math.max(r, g, b);
}

/**
 * Calculate saturation of a color
 * Reverse engineered from plexamp.js line 470735
 * 
 * @param {Color} color
 * @returns {number} Saturation value (0-100)
 */
function sat(color) {
  const r = color.red() / 255;
  const g = color.green() / 255;
  const b = color.blue() / 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  
  if (max === 0) return 0;
  return (max - min) / max * 100;
}

/**
 * Stretch a color pair to ensure minimum contrast
 * Reverse engineered from plexamp.js line 471142
 * 
 * @param {Color[]} colors - Array of colors
 * @param {number} idx1 - First index
 * @param {number} idx2 - Second index
 * @param {string} property - Property name ('lightness')
 * @param {number} threshold - Minimum difference
 */
function stretchColorPair(colors, idx1, idx2, property, threshold) {
  const color1 = colors[idx1];
  const val1 = color1[property]();
  
  const color2 = colors[idx2];
  const val2 = color2[property]();
  
  if (val1 <= val2) {
    // Decrease val1, increase val2
    colors[idx1] = color1[property](val1 - threshold);
    colors[idx2] = color2[property](val2 + threshold);
  } else {
    // Increase val1, decrease val2
    colors[idx1] = color1[property](val1 + threshold);
    colors[idx2] = color2[property](val2 - threshold);
  }
}

/**
 * Drop boring colors in stages - find best color from group
 * Reverse engineered from plexamp.js line 470939
 * 
 * @param {Color[]} group - Array of 5 colors
 * @param {Color} refColor - Reference color for comparison
 * @returns {Color} Best color from group
 */
function dropBoringColorsInStages(group, refColor) {
  // Stage 1: Try with strict filters (sat 15-100, lum 20-99)
  let filtered = group.filter(c => {
    const s = c.saturationl();
    const l = lum(c);
    return s >= 15 && s <= 100 && l >= 20 && l <= 99;
  });
  
  if (filtered.length > 0) {
    // Find most different from reference
    let best = filtered[0];
    let bestDiff = -1;
    for (const c of filtered) {
      const diff = Math.min(
        Math.abs(c.hue() - refColor.hue()),
        360 - Math.abs(c.hue() - refColor.hue())
      );
      if (diff > bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
    if (bestDiff > 20) return best;
  }
  
  // Stage 2: Try with looser filters (sat 2-40, lum 30-95)
  filtered = group.filter(c => {
    const s = c.saturationl();
    const l = lum(c);
    return s >= 2 && s <= 40 && l >= 30 && l <= 95;
  });
  
  if (filtered.length > 0) {
    let best = filtered[0];
    let bestDiff = -1;
    for (const c of filtered) {
      const diff = Math.min(
        Math.abs(c.hue() - refColor.hue()),
        360 - Math.abs(c.hue() - refColor.hue())
      );
      if (diff > bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
    if (bestDiff > 20) return best;
  }
  
  // Stage 3: Try with different filters (sat 2-40, lum 60-95)
  filtered = group.filter(c => {
    const s = c.saturationl();
    const l = lum(c);
    return s >= 2 && s <= 40 && l >= 60 && l <= 95;
  });
  
  if (filtered.length > 0) {
    let best = filtered[0];
    let bestDiff = -1;
    for (const c of filtered) {
      const diff = Math.min(
        Math.abs(c.hue() - refColor.hue()),
        360 - Math.abs(c.hue() - refColor.hue())
      );
      if (diff > bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
    if (bestDiff > 20) return best;
  }
  
  // Stage 4: Try with very loose filters (sat 5-90, lum 5-90)
  filtered = group.filter(c => {
    const s = c.saturationl();
    const l = lum(c);
    return s >= 5 && s <= 90 && l >= 5 && l <= 90;
  });
  
  if (filtered.length > 0) {
    let best = filtered[0];
    let bestDiff = -1;
    for (const c of filtered) {
      const diff = Math.min(
        Math.abs(c.hue() - refColor.hue()),
        360 - Math.abs(c.hue() - refColor.hue())
      );
      if (diff > bestDiff) {
        bestDiff = diff;
        best = c;
      }
    }
    if (bestDiff > 20) return best;
  }
  
  // Fallback: return first color
  return group[0];
}

/**
 * Pick best circular gradient colors from a palette
 * Reverse engineered from plexamp.js line 472234
 * 
 * @param {string[]} palette - Array of hex color strings (variable length)
 * @returns {string[]} Array of 4 hex strings: [topLeft, topRight, bottomRight, bottomLeft]
 */
function pickBestCircularGradientColors(palette) {
  if (!palette) return null;
  
  // Pad palette to 20 entries with default color
  const paddedPalette = [...palette];
  while (paddedPalette.length < 20) {
    paddedPalette.push('#ddd');
  }
  
  // Convert to Color objects
  const colors = paddedPalette.slice(0, 20).map(hex => new Color(hex));
  
  // Compute lum, sat, hue for each color
  for (const color of colors) {
    // These are computed on demand via methods
  }
  
  // Split into 4 groups of 5
  const group1 = colors.slice(0, 5);
  const group2 = colors.slice(5, 10);
  const group3 = colors.slice(10, 15);
  const group4 = colors.slice(15, 20);
  
  // Pick best from each group (dropBoringColorsInStages)
  const picked = [
    dropBoringColorsInStages(group1, group1[0]),
    dropBoringColorsInStages(group2, group1[0]),
    dropBoringColorsInStages(group3, group1[0]),
    dropBoringColorsInStages(group4, group1[0])
  ];
  
  // Adjust lightness based on saturation
  // From bytecode: if sat > 80, use lightness 30, else 33
  for (let i = 0; i < 4; i++) {
    const sat = picked[i].saturationl();
    const newLightness = sat > 80 ? 30 : 33;
    picked[i] = picked[i].lightness(newLightness);
  }
  
  // Ensure contrast between corners 0-1 and 2-3
  // From bytecode: threshold is 15 (r5 = 15, r8 = 20)
  const threshold = 15;
  
  // Check pair 0-1
  if (percentageDifferent(picked[0], picked[1]) < threshold) {
    stretchColorPair(picked, 0, 1, 'lightness', 20);
  }
  
  // Check pair 2-3
  if (percentageDifferent(picked[2], picked[3]) < threshold) {
    stretchColorPair(picked, 2, 3, 'lightness', 20);
  }
  
  // Convert back to hex strings
  return picked.map(c => c.hex());
}

/**
 * Pick best linear gradient colors
 * Reverse engineered from plexamp.js line 472419
 * 
 * @param {string[]} palette - Array of hex color strings
 * @returns {string[]} Array of 2 hex strings: [top, bottom], or null if empty
 */
function pickBestGradientColors(palette) {
  if (!palette) return null;
  if (palette.length === 0) return null;
  
  // Convert to Color objects
  const colors = palette.map(hex => new Color(hex));
  
  // Take first half (Math.ceil(length/2))
  const halfLength = Math.ceil(colors.length / 2);
  const firstHalf = colors.slice(0, halfLength);
  
  // Sort by HSV saturation (descending), pick most saturated
  firstHalf.sort((a, b) => b.saturationv() - a.saturationv());
  const anchor = firstHalf[0];
  
  // Calculate hue distance function
  const hueDist = (c1, c2) => {
    const h1 = c1.hue();
    const h2 = c2.hue();
    return Math.min(
      Math.abs(h1 - h2),
      360 - Math.abs(h1 - h2)
    );
  };
  
  // Sort all colors by distance from anchor
  colors.sort((a, b) => hueDist(anchor, a) - hueDist(anchor, b));
  
  // Take the two most different colors (first and last)
  const result = [anchor, colors[colors.length - 1]];
  
  // Apply darken if lightness > 20
  for (let i = 0; i < 2; i++) {
    if (result[i].lightness() > 20) {
      const darkenAmount = Math.min(0.5, result[i].lightness() / 90);
      result[i] = result[i].darken(darkenAmount);
    }
  }
  
  // Sort by lightness (descending)
  result.sort((a, b) => b.lightness() - a.lightness());
  
  // If we have exactly 2 colors and they're too similar
  if (result.length === 2) {
    if (percentageDifferent(result[0], result[1]) < 20) {
      // Adjust the second color
      if (result[1].lightness() < 50) {
        result[1] = result[1].lighten(0.75);
      } else {
        result[1] = result[1].darken(0.75);
      }
    }
  }
  
  return result.map(c => c.hex());
}

/**
 * UltraBlur class - Main entry point
 */
class UltraBlur {
  /**
   * Create UltraBlur instance
   * @param {Object} options
   * @param {string} options.host - Plex server URL (e.g. 'http://localhost:32400')
   * @param {string} options.token - Plex authentication token
   * @param {string} [options.clientId] - Client identifier (auto-generated if not provided)
   * @param {string} [options.product] - Product name (default: 'UltraBlur')
   * @param {string} [options.version] - Version (default: '1.0.0')
   * @param {string} [options.platform] - Platform (default: 'web')
   * @param {string} [options.device] - Device name (default: 'UltraBlur Client')
   */
  constructor(options = {}) {
    this.host = options.host || 'http://localhost:32400';
    this.token = options.token || '';
    this.clientId = options.clientId || `ultrablur-${Date.now()}`;
    this.product = options.product || 'UltraBlur';
    this.version = options.version || '1.0.0';
    this.platform = options.platform || 'web';
    this.device = options.device || 'UltraBlur Client';
    this.model = options.model || 'standalone';
  }

  /**
   * Build headers for Plex API requests
   * @returns {Object} Headers object
   */
  _buildHeaders() {
    return {
      'Accept': 'application/json',
      'X-Plex-Token': this.token,
      'X-Plex-Client-Identifier': this.clientId,
      'X-Plex-Product': this.product,
      'X-Plex-Version': this.version,
      'X-Plex-Platform': this.platform,
      'X-Plex-Platform-Version': '1.0',
      'X-Plex-Device': 'Web',
      'X-Plex-Device-Name': this.device,
      'X-Plex-Device-Vendor': 'unknown',
      'X-Plex-Marketplace': 'plex',
      'X-Plex-Model': this.model
    };
  }

  /**
   * Fetch UltraBlur colors from Plex server
   * @param {string} artUrl - Library metadata art path (e.g. '/library/metadata/12345/art/1234567890')
   * @returns {Promise<{topLeft: string, topRight: string, bottomRight: string, bottomLeft: string}>}
   */
  async getColors(artUrl) {
    const url = new URL('/services/ultrablur/colors', this.host);
    url.searchParams.set('url', artUrl);
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this._buildHeaders()
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch UltraBlur colors: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    return {
      topLeft: data.topLeft || data.topLeftColor || '#ddd',
      topRight: data.topRight || data.topRightColor || '#ddd',
      bottomRight: data.bottomRight || data.bottomRightColor || '#ddd',
      bottomLeft: data.bottomLeft || data.bottomLeftColor || '#ddd'
    };
  }

  /**
   * Fetch UltraBlur image from Plex server
   * @param {string} artUrl - Library metadata art path
   * @param {Object} colors - Color object with topLeft, topRight, bottomRight, bottomLeft
   * @returns {Promise<Blob>} Blurred image as Blob
   */
  async getImage(artUrl, colors) {
    const url = new URL('/services/ultrablur/image', this.host);
    url.searchParams.set('url', artUrl);
    
    if (colors.topLeft) url.searchParams.set('topLeft', colors.topLeft);
    if (colors.topRight) url.searchParams.set('topRight', colors.topRight);
    if (colors.bottomRight) url.searchParams.set('bottomRight', colors.bottomRight);
    if (colors.bottomLeft) url.searchParams.set('bottomLeft', colors.bottomLeft);
    
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: this._buildHeaders()
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch UltraBlur image: ${response.status} ${response.statusText}`);
    }
    
    return await response.blob();
  }

  /**
   * Process palette colors through the color algorithm
   * @param {string[]} palette - Array of hex colors from server
   * @returns {string[]} Array of 4 hex colors for gradient
   */
  processColors(palette) {
    return pickBestCircularGradientColors(palette);
  }

  /**
   * Render SVG gradient overlay
   * @param {string[]} colors - Array of 3-4 hex colors
   * @param {Object} options
   * @param {string} [options.mode='radial'] - 'radial' or 'linear'
   * @param {number} [options.opacity=0.7] - Fill opacity (0-1)
   * @param {string} [options.backgroundColor='#000'] - Background color
   * @param {number} [options.width] - SVG width (default: window width)
   * @param {number} [options.height] - SVG height (default: window height)
   * @returns {string} SVG string
   */
  renderGradient(colors, options = {}) {
    const {
      mode = 'radial',
      opacity = 0.7,
      backgroundColor = '#000',
      width = 1920,
      height = 1080
    } = options;

    if (!colors || colors.length === 0) {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <rect width="${width}" height="${height}" fill="${backgroundColor}"/>
      </svg>`;
    }

    const id = Math.random().toString(36).substr(2, 9);

    if (mode === 'linear') {
      // Linear gradient mode: top-to-bottom
      const topColor = colors[0] || '#000';
      const bottomColor = colors[2] || colors[0] || '#000';
      
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <defs>
          <linearGradient id="linear-${id}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="${topColor}" stop-opacity="1"/>
            <stop offset="1" stop-color="${bottomColor}" stop-opacity="1"/>
          </linearGradient>
        </defs>
        <rect width="${width}" height="${height}" fill="${backgroundColor}"/>
        <rect width="${width}" height="${height}" fill="url(#linear-${id})" fill-opacity="${opacity}"/>
      </svg>`;
    }

    // Radial gradient mode: 4 corner ellipses
    const tl = colors[0] || '#ddd';
    const tr = colors[1] || '#ddd';
    const br = colors[2] || '#ddd';
    const bl = colors[3] || '#ddd';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${width}" height="${height}">
      <defs>
        <radialGradient id="${id}-tl">
          <stop offset="0" stop-color="${tl}" stop-opacity="1"/>
          <stop offset="1" stop-color="${tl}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${id}-tr">
          <stop offset="0" stop-color="${tr}" stop-opacity="1"/>
          <stop offset="1" stop-color="${tr}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${id}-br">
          <stop offset="0" stop-color="${br}" stop-opacity="1"/>
          <stop offset="1" stop-color="${br}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${id}-bl">
          <stop offset="0" stop-color="${bl}" stop-opacity="1"/>
          <stop offset="1" stop-color="${bl}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="${backgroundColor}"/>
      <ellipse cx="0" cy="0" rx="100%" ry="100%" fill="url(#${id}-tl)" fill-opacity="${opacity}"/>
      <ellipse cx="100%" cy="0" rx="100%" ry="100%" fill="url(#${id}-tr)" fill-opacity="${opacity}"/>
      <ellipse cx="100%" cy="100%" rx="100%" ry="100%" fill="url(#${id}-br)" fill-opacity="${opacity}"/>
      <ellipse cx="0" cy="100%" rx="100%" ry="100%" fill="url(#${id}-bl)" fill-opacity="${opacity}"/>
    </svg>`;
  }

  /**
   * Render gradient to a DOM element
   * @param {HTMLElement} container - Container element
   * @param {string[]} colors - Array of 3-4 hex colors
   * @param {Object} options - renderGradient options
   */
  renderToElement(container, colors, options = {}) {
    const svg = this.renderGradient(colors, options);
    container.innerHTML = svg;
  }
}

// Export functions for direct use
export {
  Color,
  percentageDifferent,
  lum,
  sat,
  stretchColorPair,
  dropBoringColorsInStages,
  pickBestCircularGradientColors,
  pickBestGradientColors,
  UltraBlur
};

export default UltraBlur;
