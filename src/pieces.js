// The little this reader knows of LDraw's pieces. Any other may be named all the same.

// Side by side, in studs: what free cells are filled with.
export const FILL = {
  3: { 3001: [4, 2], 3002: [3, 2], 3003: [2, 2], 3004: [2, 1], 3005: [1, 1], 3006: [10, 2], 3007: [8, 2], 3008: [8, 1], 3009: [6, 1], 3010: [4, 1], 3622: [3, 1], 2456: [6, 2] },
  1: { 3020: [4, 2], 3021: [3, 2], 3022: [2, 2], 3023: [2, 1], 3024: [1, 1], 3031: [4, 4], 3034: [8, 2], 3035: [8, 4], 3036: [8, 6], 3460: [8, 1], 3623: [3, 1], 3666: [6, 1], 3710: [4, 1], 3795: [6, 2], 3832: [10, 2], 3958: [6, 6], '3068b': [2, 2], '3069b': [2, 1], '3070b': [1, 1] },
};
const TILES = new Set(['3068b', '3069b', '3070b']); // only where asked for
export const fillers = (plates, only) => {
  const all = Object.entries(FILL[plates] ?? {});
  const named = (only ?? ['*']).filter((n) => n !== '*').map((n) => all.find(([k]) => k === n)).filter(Boolean);
  const rest = !only || only.includes('*') ? all.filter(([k]) => !TILES.has(k) && !named.some(([n]) => n === k)) : [];
  const big = (l) => l.sort((a, b) => b[1][0] * b[1][1] - a[1][0] * a[1][1]);
  return [big(named), big(rest)];
};

// Of two hands: on a left copy, the other one.
const PAIRS = [['43722', '43723'], ['41769', '41770'], ['41747', '41748'], ['41749', '41750'], ['50304', '50305'], ['54383', '54384'], ['29119', '29120'], ['24299', '24307']];
export const TWIN = Object.fromEntries(PAIRS.flatMap(([a, b]) => [[a, b], [b, a]]));
// Not the same on their left and right, but so on their front and back.
export const ENDED = new Set(['44301', '44302', '30540', '30541', '30386', '30387', '30383']);

// Families of pieces that go by a name; a model may have its own (`kind`). A host may know
// more of them, or draw its own.
export const KIND = {
  eye: ['4070', '98138', '6141'],
  claw: ['15070', '49668'],
  horn: ['53451', '13564'],
  antenna: ['4592c01', '3957a', '3957b'],
  spike: ['24482'],
};
// Their LDraw origin is at their foot: they stand on the floor of their cell.
export const FOOT = new Set(['4592c01', '3957a', '3957b', '24482']);

// Colors by their LDraw name, the common ones.
export const COLOR = {
  black: 0, blue: 1, green: 2, dark_turquoise: 3, red: 4, dark_pink: 5, brown: 6, light_grey: 7, dark_grey: 8, light_blue: 9, bright_green: 10, pink: 13, yellow: 14, white: 15, tan: 19, purple: 22, orange: 25, magenta: 26, lime: 27, dark_tan: 28, trans_clear: 47, trans_red: 36, trans_yellow: 46, trans_blue: 33, trans_green: 34, reddish_brown: 70, light_bluish_grey: 71, dark_bluish_grey: 72, dark_red: 320, dark_green: 288, dark_blue: 272, sand_green: 378,
};

// How they look, for a picture.
export const LOOK = {
  0: '#2b2f33', 1: '#0055bf', 2: '#257a3e', 3: '#00838f', 4: '#c91a09', 5: '#c870a0', 6: '#583927', 7: '#9ba19d', 8: '#6d6e5c', 9: '#b4d2e3', 10: '#4b9f4a', 13: '#fc97ac', 14: '#f2cd37', 15: '#ffffff', 19: '#e4cd9e', 22: '#81007b', 25: '#fe8a18', 26: '#923978', 27: '#bbe90b', 28: '#958a73', 33: '#3f6fd0', 34: '#3fa060', 36: '#e04030', 46: '#f5e030', 47: '#eef4f6', 70: '#582a12', 71: '#a0a5a9', 72: '#6c6e68', 272: '#0a3463', 288: '#184632', 320: '#720e0f', 378: '#a0bcac',
};
