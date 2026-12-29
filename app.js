import { RATIOS, build, toCss, toTailwind, toJson, grade, showRatio, contrast, parseHex } from './core.js';
const $ = (id) => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
let scale = null;
const FORMATS = {
  css: [toCss, 'scales.css', 'Load this file first, then use names such as var(--text-lg) and var(--space-4).'],
  tw: [toTailwind, 'app.css', 'Spacing exports as one --spacing unit, which Tailwind multiplies: p-4 is four units. Its default type sizes you do not replace stay available.'],
  json: [toJson, 'tokens.json', 'Follows the Design Tokens Community Group shape, with $type and $value. Check that your tool reads object values for dimensions and colours.'],
};
RATIOS.forEach(([n, v]) => { const o = el('option', `${v} ${n}`); o.value = v; $('ratio').append(o); });
{ const o = el('option', 'Custom'); o.value = 'custom'; $('ratio').append(o); $('ratio').value = '1.25'; }
const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));

function render() {
  $('customf').hidden = $('ratio').value !== 'custom';
  try {
    scale = build({ base: num('base'), ratio: $('ratio').value === 'custom' ? num('custom') : num('ratio'), unit: num('unit'), up: num('up'), colour: $('colour').value, name: $('name').value });
    $('msg').textContent = '';
  } catch (e) { $('msg').textContent = e.message + ' Showing the last valid scale.'; return; }
  const step = Object.fromEntries(scale.colour.steps.map((s) => [s.name, s]));
  const root = document.documentElement.style;
  root.setProperty('--d', step[900].hex); root.setProperty('--m', step[600].hex); root.setProperty('--t', step[50].hex);
  $('pick').value = scale.colour.brand.hex;
  type();
  $('space').replaceChildren(...scale.space.map((s) => { const li = el('li'), b = el('div', null, 'bar'); b.style.width = s.px + 'px'; li.append(key(s.name, `${s.px}px`), b); return li; }));
  $('ramp').replaceChildren(...[scale.colour.brand, ...scale.colour.steps].map((c) => {
    const tr = el('tr'); tr.style.background = c.hex; tr.style.color = c.text; if (c.name === scale.colour.nearest) tr.className = 'near';
    tr.append(...[c.name === 'brand' ? 'Yours' : c.name, c.hex, showRatio(c.onWhite) + ':1', showRatio(c.onBlack) + ':1', grade(c.onWhite)].map((t) => el('td', t))); return tr;
  }));
  const b = scale.colour.brand;
  $('note').textContent = `${b.hex} has ${showRatio(b.onWhite)}:1 contrast on white. ${b.onWhite >= 4.5 ? 'It works for body text there.' : 'Use step 600 or darker for body text there.'}`;
  $('pairs').replaceChildren(...[['700', '100'], ['100', '800'], ['950', '300']].map(([f, g]) => {
    const d = el('div'); d.style.color = step[f].hex; d.style.background = step[g].hex;
    d.append(el('strong', `${f} on ${g}`), el('span', `${showRatio(contrast(step[f].hex, step[g].hex))}:1, ${grade(contrast(step[f].hex, step[g].hex))}`)); return d;
  }));
  code();
  const q = new URLSearchParams({ base: $('base').value, ratio: $('ratio').value === 'custom' ? $('custom').value : $('ratio').value, up: $('up').value, unit: $('unit').value, colour: scale.colour.brand.hex.slice(1), name: scale.name });
  history.replaceState(null, '', '#' + q);
}
function key(name, detail) { const k = el('div', null, 'k'); k.append(el('b', name), ' ', el('span', detail)); return k; }
function type() {
  $('type').replaceChildren(...[...scale.type].reverse().map((t) => { const li = el('li'), s = el('div', $('sample').value || 'Sample', 's'); s.style.fontSize = t.rem + 'rem'; s.style.lineHeight = Math.max(t.line, 1.2); li.append(key(t.name, `${t.px}px / ${t.line}`), s); return li; }));
}
const fmt = () => FORMATS[document.querySelector('[name=fmt]:checked').value];
function code() { const [f, , note] = fmt(); $('code').textContent = f(scale); $('fnote').textContent = note; $('done').textContent = ''; }
async function copy(text, ok, out) { try { await navigator.clipboard.writeText(text); out.textContent = ok; } catch { out.textContent = 'Your browser blocked copying. Select the text and copy it by hand.'; } }
$('copy').onclick = () => copy($('code').textContent, 'Copied', $('done'));
$('share').onclick = () => copy(location.href, 'Link copied', $('msg'));
$('save').onclick = () => { const a = el('a'), u = URL.createObjectURL(new Blob([$('code').textContent], { type: 'text/plain' })); a.href = u; a.download = fmt()[1]; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); $('done').textContent = `Saved ${a.download}`; };

{ const q = new URLSearchParams(location.hash.slice(1));
  for (const k of ['base', 'up', 'unit', 'name']) if (q.get(k)) $(k).value = q.get(k);
  if (q.get('ratio')) { $('ratio').value = q.get('ratio'); if ($('ratio').selectedIndex < 0) { $('ratio').value = 'custom'; $('custom').value = q.get('ratio'); } }
  try { if (q.get('colour')) $('colour').value = parseHex(q.get('colour')); } catch {} }
$('form').onsubmit = (e) => e.preventDefault();
$('form').addEventListener('input', (e) => { if (e.target === $('pick')) $('colour').value = $('pick').value; render(); });
$('sample').oninput = () => scale && type();
$('formats').onchange = () => scale && code();
render();
if (!scale) { for (const [k, v] of Object.entries({ base: 16, up: 6, unit: 4, name: 'brand', custom: 1.3 })) $(k).value = v; $('ratio').value = '1.25'; $('colour').value = '#b3123f'; render(); }
