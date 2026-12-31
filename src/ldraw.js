// To LDraw (https://www.ldraw.org/article/218.html): 20 units a stud, 24 a brick, y down,
// a piece's front towards -z. Free cells become bricks and plates.

import { DIRS, square } from './parse.js';
import { about, cross, move, put, times } from './matrix.js';
import { fill } from './fill.js';
import { COLOR, ENDED, FOOT, TWIN } from './pieces.js';
import { leaning, turnOf } from './resolve.js';

const GREY = 7;

const round = (v) => String(Math.round(v * 1000) / 1000 + 0);
export function colorOf(list) {
  const c = (list ?? []).find((v) => v !== '*') ?? GREY;
  return typeof c === 'number' ? c : c[0] === '#' ? `0x2${c.slice(1).toUpperCase()}` : COLOR[c] ?? GREY;
}
function lineOf(copy, p, name) {
  const [up, front] = [DIRS[p.studs[0]], DIRS[p.points.find((d) => square(d, p.studs[0]))]];
  const side = cross(up, front); // to its right as drawn
  const top = p.shift.map((v, i) => ((FOOT.has(name) ? -1 : 1) * up[i] * p.size[i]) / 2 + v);
  const axes = [side[0], up[0], front[0], 0, side[1], up[1], front[1], 0, side[2], up[2], front[2], 0];
  const lean = leaning(p);
  const stand = times(copy.matrix, move(p.at));
  let m = times(times(lean ? times(stand, lean) : stand, move(top)), times(axes, about([0, -1, 0], turnOf(p.turn))));
  // A piece is never mirrored: turned to look the same.
  if (copy.flipped) m = times(m, ENDED.has(name) ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0] : [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  // Our axes to LDraw's on both sides: y and z change sign.
  const s = [1, -1, -1];
  const at = put(m, [0, 0, 0]).map((v, i) => round(v * 20 * s[i]));
  const r = [0, 1, 2].flatMap((a) => [0, 1, 2].map((b) => round(m[a * 4 + b] * s[a] * s[b])));
  return `1 ${colorOf(p.color)} ${at.join(' ')} ${r.join(' ')} ${(copy.flipped && TWIN[name]) || name}.dat`;
}

export function toLdraw(rig) {
  const lines = [`0 ${rig.info.title || rig.name}`, `0 Name: ${rig.name}.ldr`];
  for (const copy of rig.parts) {
    lines.push('0 STEP', `0 // ${copy.id}`);
    for (const p of [...fill(copy.cells).pieces, ...copy.pieces]) {
      const name = p.name.find((n) => /^\d+[a-z0-9]*$/.test(n));
      lines.push(name ? lineOf(copy, p, name) : `0 // ${p.name.join(', ')}: no LDraw number`);
    }
  }
  return `${lines.join('\r\n')}\r\n`;
}
