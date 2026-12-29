// Pure logic for design scales. No DOM access.
export const RATIOS = [
  ['Minor second', 1.067], ['Major second', 1.125], ['Minor third', 1.2], ['Major third', 1.25],
  ['Perfect fourth', 1.333], ['Augmented fourth', 1.414], ['Perfect fifth', 1.5], ['Golden ratio', 1.618],
];
export const SPACE_STEPS = [0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24];
// Contrast against white that each step is solved for. 600 and darker always pass 4.5:1 on white.
export const RAMP_TARGETS = { 50: 1.06, 100: 1.15, 200: 1.33, 300: 1.68, 400: 2.4, 500: 3.3, 600: 4.8, 700: 6.9, 800: 9.6, 900: 12.6, 950: 16 };

const round = (n, d) => Number(n.toFixed(d));

export function parseHex(input) {
  const s = String(input ?? '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) return '#' + [...s].map((c) => c + c).join('');
  if (/^[0-9a-f]{6}$/.test(s)) return '#' + s;
  throw new Error('Enter the colour as a hex value, such as #0b7a75.');
}
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export function luminance(hex) {
  const [r, g, b] = channels(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
// Never round a ratio up across a pass mark: 4.499 shows as 4.49, not 4.50.
export const showRatio = (r) => (Math.floor(r * 100 + 1e-9) / 100).toFixed(2);

export function hexToOklch(hex) {
  const [r, g, b] = channels(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}
function oklchToLinear({ l, c, h }) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
}
// Reduce chroma, not hue or lightness, until the colour fits in sRGB.
export function oklchToHex(lch) {
  const fits = (c) => oklchToLinear({ ...lch, c }).every((v) => v >= -0.0002 && v <= 1.0002);
  let c = lch.c;
  if (!fits(c)) {
    let lo = 0, hi = c;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
    c = lo;
  }
  return '#' + oklchToLinear({ ...lch, c })
    .map((v) => Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('');
}

export function colourRamp(input) {
  const brand = parseHex(input), base = hexToOklch(brand);
  const chroma = base.c < 0.004 ? 0 : base.c;
  const steps = Object.entries(RAMP_TARGETS).map(([name, target]) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 26; i++) {
      const l = (lo + hi) / 2;
      // Very pale and very dark steps carry less colour, so they stay usable as page and text colours.
      if (contrast(oklchToHex({ l, c: chroma * taper(l), h: base.h }), '#ffffff') < target) hi = l; else lo = l;
    }
    const hex = oklchToHex({ l: lo, c: chroma * taper(lo), h: base.h });
    return describe(name, hex);
  });
  const own = contrast(brand, '#ffffff');
  const nearest = steps.reduce((a, b) => Math.abs(Math.log(b.onWhite / own)) < Math.abs(Math.log(a.onWhite / own)) ? b : a).name;
  return { brand: describe('brand', brand), steps, nearest };
}
const taper = (l) => (l > 0.8 ? Math.max(0.12, 1 - (l - 0.8) * 4.2) : l < 0.4 ? Math.max(0.45, l / 0.4) : 1);
function describe(name, hex) {
  const onWhite = contrast(hex, '#ffffff'), onBlack = contrast(hex, '#000000');
  return { name, hex, onWhite, onBlack, text: onWhite >= 4.5 ? '#ffffff' : '#000000', textRatio: onWhite >= 4.5 ? onWhite : onBlack };
}
export const grade = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large text only' : 'Not for text');

export function typeScale(base, ratio, up = 6, down = 2) {
  number(base, 8, 40, 'Base size'); number(ratio, 1.01, 2, 'Ratio');
  whole(up, 1, 9, 'Steps up'); whole(down, 0, 3, 'Steps down');
  const small = ['sm', 'xs', '2xs'], large = ['lg', 'xl', ...Array.from({ length: 8 }, (_, i) => `${i + 2}xl`)];
  const out = [];
  for (let i = -down; i <= up; i++) {
    const px = base * ratio ** i;
    out.push({ name: i < 0 ? small[-i - 1] : i === 0 ? 'base' : large[i - 1], step: i, px: round(px, 2), rem: round(px / 16, 4), line: lineHeight(px) });
  }
  return out;
}
// Small text gets open leading, display sizes tighten towards 1.05.
export function lineHeight(px) { return round(Math.min(1.6, Math.max(1.05, 1.02 + 9.2 / px)), 2); }

export function spacingScale(unit) {
  number(unit, 1, 16, 'Spacing unit');
  return SPACE_STEPS.map((n) => ({ name: String(n), px: round(unit * n, 2), rem: round(unit * n / 16, 4) }));
}
function number(v, min, max, label) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error(`${label} must be a number from ${min} to ${max}.`);
}
function whole(v, min, max, label) { number(v, min, max, label); if (!Number.isInteger(v)) throw new Error(`${label} must be a whole number.`); }
export function cleanName(s) {
  const n = String(s ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  if (!/^[a-z]/.test(n)) throw new Error('Colour name must start with a letter.');
  return n;
}

export function build({ base, ratio, unit, colour, name = 'brand', up = 6, down = 2 }) {
  return { name: cleanName(name), unit, type: typeScale(base, ratio, up, down), space: spacingScale(unit), colour: colourRamp(colour) };
}
const cssKey = (n) => n.replace('.', '_');
export function toCss(s) {
  return [':root {',
    ...s.type.flatMap((t) => [`  --text-${t.name}: ${t.rem}rem;`, `  --leading-${t.name}: ${t.line};`]), '',
    ...s.space.map((x) => `  --space-${cssKey(x.name)}: ${x.rem}rem;`), '',
    `  --color-${s.name}: ${s.colour.brand.hex};`,
    ...s.colour.steps.map((c) => `  --color-${s.name}-${c.name}: ${c.hex};`), '}', ''].join('\n');
}
export function toTailwind(s) {
  return ['@import "tailwindcss";', '', '@theme {',
    ...s.type.flatMap((t) => [`  --text-${t.name}: ${t.rem}rem;`, `  --text-${t.name}--line-height: ${t.line};`]), '',
    `  --spacing: ${round(s.unit / 16, 4)}rem;`, '',
    `  --color-${s.name}: ${s.colour.brand.hex};`,
    ...s.colour.steps.map((c) => `  --color-${s.name}-${c.name}: ${c.hex};`), '}', ''].join('\n');
}
export function toJson(s) {
  const dim = (x) => ({ $value: { value: x.rem, unit: 'rem' } });
  const col = (c) => ({ $value: { colorSpace: 'srgb', components: channels(c.hex).map((v) => round(v, 4)), hex: c.hex } });
  const from = (arr, f) => Object.fromEntries(arr.map((x) => [cssKey(x.name), f(x)]));
  return JSON.stringify({
    text: { $type: 'dimension', ...from(s.type, dim) },
    leading: { $type: 'number', ...from(s.type, (t) => ({ $value: t.line })) },
    space: { $type: 'dimension', ...from(s.space, dim) },
    color: { $type: 'color', [s.name]: { base: col(s.colour.brand), ...from(s.colour.steps, col) } },
  }, null, 2) + '\n';
}
