// Rows of a 3 by 4 matrix, flat: x' = m0 x + m1 y + m2 z + m3, and so on.

export const move = ([x, y, z]) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const times = (a, b) => {
  const out = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) out.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0));
  }
  return out;
};
export const put = (m, [x, y, z]) => [0, 4, 8].map((r) => m[r] * x + m[r + 1] * y + m[r + 2] * z + m[r + 3]);
// Back from where one of ours leads: a turn, mirrored or not, then a move.
export const invert = (m) => {
  const [x, y, z] = [m[3], m[7], m[11]];
  return [0, 1, 2].flatMap((c) => [m[c], m[4 + c], m[8 + c], -(m[c] * x + m[4 + c] * y + m[8 + c] * z)]);
};
// About a line through the origin, right-handed, degrees.
export const about = ([x, y, z], degrees) => {
  const a = (degrees * Math.PI) / 180;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const k = 1 - c;
  return [k * x * x + c, k * x * y - s * z, k * x * z + s * y, 0, k * x * y + s * z, k * y * y + c, k * y * z - s * x, 0, k * x * z - s * y, k * y * z + s * x, k * z * z + c, 0];
};
// Left for right, about x = at.
export const flip = (at) => [-1, 0, 0, 2 * at, 0, 1, 0, 0, 0, 0, 1, 0];
export const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
export const mean = (list) => list[0].map((_, i) => list.reduce((n, p) => n + p[i], 0) / list.length);
