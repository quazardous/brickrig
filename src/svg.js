// A picture at rest, boxes only, seen from its front, above and aside.

import { cross, mean } from './matrix.js';
import { boxesOf } from './resolve.js';
import { DIRS } from './parse.js';
import { colorOf } from './ldraw.js';
import { LOOK } from './pieces.js';

// Where one looks from: round it from its front, then up, in degrees.
export const VIEWS = { corner: [35, 32], front: [0, 0], back: [180, 0], right: [90, 0], left: [-90, 0], top: [0, 89.9], behind: [215, 32] };
const FACES = [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]];
const HUES = ['#d9925c', '#5f9fcf', '#d8c060', '#d06060', '#58c088', '#a868c8', '#88c860', '#d870a8']; // a part without a color
const minus = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);

// What a kind of piece looks like, more or less: [how wide its far end is, where that end is].
const FORM = { claw: [0.2, 'points'], horn: [0.2, 'points'], spike: [0.15, 'studs'], antenna: [0.35, 'studs'] };
// The corners of a box, by three bits: x, y, z.
function shaped(box, corners) {
  const [thin, by] = FORM[box.kind] ?? [];
  if (!thin) return corners;
  const way = DIRS[box[by][0]];
  const axis = way.findIndex((v) => v);
  const far = way[axis] > 0 ? 1 : 0;
  const ends = [0, 1].map((e) => mean(corners.filter((_, n) => ((n >> axis) & 1) === e)));
  return corners.map((c, n) => {
    const end = (n >> axis) & 1;
    if (box.kind !== 'antenna' && end !== far) return c;
    const k = box.kind === 'antenna' && end !== far ? 0.6 : thin;
    const long = box.kind === 'antenna' && end === far ? 0.6 : 0; // it goes beyond its cell
    return c.map((v, i) => ends[end][i] + (v - ends[end][i]) * k + (ends[far][i] - ends[1 - far][i]) * long);
  });
}

// An eye, on the face it looks from: white, iris, pupil. How wide, in studs, and its color.
const EYE = [[0.42, '#f4f6f8'], [0.27, '#2f9fe0'], [0.14, '#141414']];
function eyeOf(box, corners) {
  const way = DIRS[box.points[0]];
  const axis = way.findIndex((v) => v);
  const side = corners.filter((_, n) => ((n >> axis) & 1) === (way[axis] > 0 ? 1 : 0));
  const at = mean(side);
  const [u, v] = [1, 2].map((n) => minus(side[n], side[0])).map((d) => d.map((x) => x / Math.hypot(...d)));
  const out = minus(at, mean(corners)).map((x) => x * 0.02);
  return EYE.map(([wide, fill], n) => ({ fill, at: at.map((x, i) => x + out[i] * (n + 1)), pts: Array.from({ length: 20 }, (_, k) => at.map((x, i) => x + wide * (u[i] * Math.cos(k * Math.PI / 10) + v[i] * Math.sin(k * Math.PI / 10)))) }));
}

const toneOf = (list) => {
  if (!list || list[0] === '*') return null;
  const c = colorOf(list);
  return typeof c === 'number' ? LOOK[c] ?? null : `#${c.slice(3)}`;
};
const lit = (tone, light) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(tone.slice(i, i + 2), 16) * light)).toString(16).padStart(2, '0')).join('')}`;

// All its faces, in studs: their corners, the way they look, their tone (null: up to the
// reader), and of an eye what is drawn on it.
export const facesOf = (rig) => rig.parts.flatMap((copy) => boxesOf(copy).flatMap(({ box, corners: whole }) => {
  const corners = shaped(box, whole);
  const middle = mean(corners);
  const sides = FACES.map((f) => {
    const pts = f.map((i) => corners[i]);
    return { part: copy.part, box, pts, at: mean(pts), out: minus(mean(pts), middle), tone: toneOf(box.color), drawn: false };
  });
  const eyes = box.kind === 'eye' ? eyeOf(box, corners).map((d) => ({ part: copy.part, box, pts: d.pts, at: d.at, out: minus(d.at, middle), tone: d.fill, drawn: true })) : [];
  return [...sides, ...eyes];
}));

export function toSvg(rig, size = 640, from = 'corner') {
  const [TURN, TILT] = VIEWS[from].map((d) => (d * Math.PI) / 180);
  const eye = [Math.sin(TURN) * Math.cos(TILT), Math.sin(TILT), Math.cos(TURN) * Math.cos(TILT)];
  const right = [Math.cos(TURN), 0, -Math.sin(TURN)];
  const up = cross(eye, right);
  const flat = (p) => [dot(p, right), -dot(p, up)];
  const names = [...new Set(rig.parts.map((p) => p.part))];
  const faces = [];
  for (const f of facesOf(rig)) {
    if (dot(f.out, eye) <= 1e-6) continue;
    const light = 0.62 + 0.42 * Math.max(0, dot(f.out, [0.35, 0.85, 0.4]) / Math.hypot(...f.out));
    faces.push({ far: dot(f.at, eye), pts: f.pts.map(flat), fill: f.drawn ? f.tone : lit(f.tone ?? HUES[names.indexOf(f.part) % HUES.length], light) });
  }
  faces.sort((a, b) => a.far - b.far);
  const all = faces.flatMap((f) => f.pts);
  const lo = [0, 1].map((i) => Math.min(...all.map((p) => p[i])) - 0.5);
  const wide = [0, 1].map((i) => Math.max(...all.map((p) => p[i])) + 0.5 - lo[i]);
  const k = size / Math.max(...wide);
  const n = (v) => v.toFixed(1);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(wide[0] * k)}" height="${n(wide[1] * k)}" stroke="#222" stroke-width="1" stroke-linejoin="round">`,
    ...faces.map((f) => `<path fill="${f.fill}" d="M${f.pts.map((p) => p.map((v, i) => n((v - lo[i]) * k)).join(' ')).join('L')}Z"/>`),
    '</svg>', '',
  ].join('\n');
}
