// Colour helpers for custom colours. Pure: unit-tested.
export const HEX_COLOR_RE = /^#[0-9A-F]{6}$/;

// '#abc', '#aabbcc', 'AABBCC' -> '#AABBCC'; anything else -> null.
export function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  let v = value.trim().toUpperCase();
  if (!v.startsWith('#')) v = `#${v}`;
  if (/^#[0-9A-F]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return HEX_COLOR_RE.test(v) ? v : null;
}

export const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

export const rgbToHex = (r, g, b) => `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;

// WCAG 2.x relative luminance (0 = black, 1 = white).
export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Dark text needs a dark secondary line (date/eyebrow) too, whatever colour was picked.
export const isDarkColor = hex => relativeLuminance(hex) < 0.18;
