# 0lus

A design scale generator. One base size, one ratio and one brand colour become a type scale, a spacing scale and a contrast-checked colour ramp.

**Use it: https://0lus.github.io**

- Type sizes in rem with a suggested line height for each
- Spacing steps built from one unit
- An 11-step colour ramp, with contrast against white and black for every step
- Exports CSS variables, Tailwind v4 `@theme` CSS, or JSON tokens
- Settings live in the link, so a scale can be shared
- No dependencies, build step, tracking or server

## How the ramp works

The hue of your colour is kept in OKLCH. Each step is then solved for a fixed WCAG 2 contrast ratio against white, and chroma is reduced where sRGB cannot show the colour. Steps 600 to 950 always reach 4.5:1 on white. The tests check this around the full hue circle.

Your exact colour is exported as its own value, because it may fall between two steps.

## Limits

- One colour ramp at a time, in sRGB only
- Rem values assume 16px is 1rem
- Tailwind spacing exports as a single `--spacing` unit, which Tailwind multiplies
- JSON follows the Design Tokens Community Group shape. Not every tool reads object values yet
- Contrast ratios check colour pairs, not a finished design

## Develop

```sh
npm test        # needs Node 20 or later
npm start       # http://localhost:8000
```

`core.js` has no DOM access and can be imported on its own.

Not affiliated with Tailwind Labs.

## License

MIT
