import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../core.js';

test('contrast matches WCAG reference values', () => {
  assert.equal(c.contrast('#000000', '#ffffff'), 21);
  assert.equal(c.showRatio(c.contrast('#777777', '#ffffff')), '4.47');
  assert.equal(c.showRatio(c.contrast('#767676', '#ffffff')), '4.54');
  assert.equal(c.showRatio(4.4999), '4.49');
});
test('hex parsing', () => {
  assert.equal(c.parseHex(' #0AF '), '#00aaff');
  assert.equal(c.parseHex('0b7a75'), '#0b7a75');
  for (const bad of ['', 'red', '#12345', '#gggggg', null]) assert.throws(() => c.parseHex(bad), /hex/);
});
test('OKLCH round trip stays within one level per channel', () => {
  for (const h of ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#0b7a75', '#ffe100', '#808080']) {
    const back = c.oklchToHex(c.hexToOklch(h));
    for (const i of [1, 3, 5]) assert.ok(Math.abs(parseInt(h.slice(i, i + 2), 16) - parseInt(back.slice(i, i + 2), 16)) <= 1, `${h} ${back}`);
  }
});
test('every hue gives an ordered ramp with 600 and darker passing on white', () => {
  const inputs = ['#000000', '#ffffff', '#808080', '#ffff00', '#0000ff', '#00ff00', '#ff00ff'];
  for (let h = 0; h < 360; h += 10) inputs.push(c.oklchToHex({ l: 0.65, c: 0.2, h }));
  for (const i of inputs) {
    const { steps } = c.colourRamp(i);
    steps.forEach((s, n) => {
      if (n) assert.ok(s.onWhite > steps[n - 1].onWhite, `${i} step ${s.name}`);
      if (Number(s.name) >= 600) assert.ok(s.onWhite >= 4.5, `${i} ${s.name} ${s.onWhite}`);
      assert.ok(s.textRatio >= 4.5);
    });
    const on = (n) => steps.find((s) => s.name === n).hex;
    assert.ok(c.contrast(on('700'), on('100')) >= 4.5, i);
  }
});
test('greys stay grey', () => {
  for (const s of c.colourRamp('#808080').steps) assert.equal(new Set(s.hex.slice(1).match(/../g)).size, 1, s.hex);
});
test('type scale', () => {
  const t = c.typeScale(16, 1.25, 3, 2);
  assert.deepEqual(t.map((x) => x.name), ['xs', 'sm', 'base', 'lg', 'xl', '2xl']);
  assert.deepEqual(t.map((x) => x.px), [10.24, 12.8, 16, 20, 25, 31.25]);
  assert.equal(t[2].rem, 1);
  assert.ok(t.every((x, i) => !i || x.line <= t[i - 1].line));
});
test('invalid numbers are refused', () => {
  for (const b of [NaN, 0, 1000, '16', Infinity]) assert.throws(() => c.typeScale(b, 1.2), /Base size/);
  assert.throws(() => c.typeScale(16, 1), /Ratio/);
  assert.throws(() => c.typeScale(16, 1.2, 2.5), /whole/);
  assert.throws(() => c.spacingScale(0), /Spacing/);
});
test('names are safe for CSS', () => {
  assert.equal(c.cleanName(' My Brand!; } '), 'my-brand');
  assert.throws(() => c.cleanName('123'), /letter/);
});
test('exports carry the same values', () => {
  const s = c.build({ base: 18, ratio: 1.2, unit: 4, colour: '#0b7a75' });
  const css = c.toCss(s), tw = c.toTailwind(s), j = JSON.parse(c.toJson(s));
  assert.match(css, /--text-base: 1\.125rem;/); assert.match(css, /--space-0_5: 0\.125rem;/); assert.match(css, /--space-4: 1rem;/);
  assert.match(tw, /@theme \{/); assert.match(tw, /--text-base--line-height: 1\.53;/); assert.match(tw, /--spacing: 0\.25rem;/);
  assert.deepEqual(j.text.base.$value, { value: 1.125, unit: 'rem' });
  for (const x of s.colour.steps) { assert.ok(css.includes(x.hex)); assert.ok(tw.includes(x.hex)); assert.equal(j.color.brand[x.name].$value.hex, x.hex); }
  assert.ok(!JSON.stringify(Object.keys(j.space)).includes('.'));
});
