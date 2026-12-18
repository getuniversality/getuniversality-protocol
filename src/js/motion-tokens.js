// MOTION TOKENS: every JS-side motion constant lives here. CSS-side durations and easings live in tokens.css.
export const SPRING = { k: 170, c: 22 };           // damped spring used by reveals
export const STAGGER_MS = 70;                     // delay between siblings entering together
export const TILT = { max: 7, damp: 0.12, perspective: 800 };       // degrees, lerp factor, px
export const MAGNET = { radius: 80, pull: 0.32, max: 10, damp: 0.18 }; // px reach beyond the box, fraction, px, lerp
export const FIELD = { perPx: 18, min: 28, max: 80, link: 110, attract: 150, speed: 0.35 }; // constellation canvas
export const CURSOR = { size: 360, damp: 0.16 };
export const INTRO = { base: 150, perWord: 38, cap: 700, total: 1800 };   // ms; sequence finishes under 1.6s
export const PARALLAX = { sky: 0.28, hero: 0.12 };
export const DRAW = { start: 0.8, span: 0.9 };    // path-draw: viewport line, fraction of section height
