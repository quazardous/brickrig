// A picture at rest, boxes only, seen from its front, above and aside.

import { cross, mean } from './matrix.js';
import { boxesOf } from './resolve.js';

const [TURN, TILT] = [35, 32].map((d) => (d * Math.PI) / 180);
const FACES = [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]];
const HUES = [28, 205, 48, 0, 150, 280, 95, 330];
const minus = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);

export function toSvg(rig, size = 640) {
  const eye = [Math.sin(TURN) * Math.cos(TILT), Math.sin(TILT), Math.cos(TURN) * Math.cos(TILT)];
  const right = [Math.cos(TURN), 0, -Math.sin(TURN)];
  const up = cross(eye, right);
  const names = [...new Set(rig.parts.map((p) => p.part))];
  const faces = [];
  for (const copy of rig.parts) {
    const hue = HUES[names.indexOf(copy.part) % HUES.length];
    for (const { box, corners } of boxesOf(copy)) {
      const middle = mean(corners);
      for (const f of FACES) {
        const pts = f.map((i) => corners[i]);
        const at = mean(pts);
        const out = minus(at, middle);
        const long = Math.hypot(...out);
        if (dot(out, eye) <= 1e-6) continue;
        const light = 34 + 30 * Math.max(0, dot(out, [0.35, 0.85, 0.4]) / long);
        faces.push({ far: dot(at, eye), pts: pts.map((p) => [dot(p, right), -dot(p, up)]), fill: `hsl(${hue} ${box.name ? 85 : 45}% ${(light - (box.name ? 12 : 0)).toFixed(0)}%)` });
      }
    }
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
