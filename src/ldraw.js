// To LDraw (https://www.ldraw.org/article/218.html): 20 units a stud, 24 a brick, y down,
// a piece's front towards -z. Free cells become 1xN bricks and plates.

import { DIRS } from './parse.js';
import { cross, move, put, times } from './matrix.js';

const RUNS = { 3: { 1: '3005', 2: '3004', 3: '3622', 4: '3010' }, 1: { 1: '3024', 2: '3023', 3: '3623', 4: '3710' } };
const GREY = 7;

// Cells side by side, along x, up to four.
function runsOf(cells) {
  const left = [...cells].sort((a, b) => a.at[1] - b.at[1] || a.at[2] - b.at[2] || a.at[0] - b.at[0]);
  const out = [];
  while (left.length) {
    const first = left.shift();
    let n = 1;
    while (n < 4 && left[0] && left[0].size[1] === first.size[1] && Math.abs(left[0].at[1] - first.at[1]) < 1e-6 && Math.abs(left[0].at[2] - first.at[2]) < 1e-6 && Math.abs(left[0].at[0] - first.at[0] - n) < 1e-6) {
      left.shift();
      n++;
    }
    out.push({ name: RUNS[Math.round(first.size[1] / 0.4)][n], at: [first.at[0] + (n - 1) / 2, first.at[1], first.at[2]], size: [n, first.size[1], 1], points: 'front', studs: 'up' });
  }
  return out;
}

const round = (v) => String(Math.round(v * 1000) / 1000 + 0);
function lineOf(copy, p) {
  const [up, front] = [DIRS[p.studs], DIRS[p.points]];
  const side = cross(up, front); // to its right as drawn
  const top = p.at.map((v, i) => v + (up[i] * p.size[i]) / 2);
  const turn = [side[0], up[0], front[0], 0, side[1], up[1], front[1], 0, side[2], up[2], front[2], 0];
  let m = times(times(copy.matrix, move(top)), turn);
  if (copy.flipped) m = times(m, [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]); // a piece is not mirrored: turned the same way
  // Our axes to LDraw's on both sides: y and z change sign.
  const s = [1, -1, -1];
  const at = put(m, [0, 0, 0]).map((v, i) => round(v * 20 * s[i]));
  const r = [0, 1, 2].flatMap((a) => [0, 1, 2].map((b) => round(m[a * 4 + b] * s[a] * s[b])));
  return `1 ${p.color ?? copy.color ?? GREY} ${at.join(' ')} ${r.join(' ')} ${p.name}.dat`;
}

export function toLdraw(rig) {
  const lines = [`0 ${rig.info.title || rig.name}`, `0 Name: ${rig.name}.ldr`];
  for (const copy of rig.parts) {
    lines.push('0 STEP', `0 // ${copy.id}`);
    for (const p of [...runsOf(copy.cells), ...copy.pieces]) {
      if (/^\d+[a-z0-9]*$/.test(p.name)) lines.push(lineOf(copy, p));
      else lines.push(`0 // ${p.name}: no LDraw number`);
    }
  }
  return `${lines.join('\r\n')}\r\n`;
}
