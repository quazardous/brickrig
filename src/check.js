// What reads well but may be a slip, or would not hold or stand if it were real. Each check
// has a name, and comes with a level of likelihood (CHECKS, parse.js), unless the profile, the
// model or the part says otherwise.

import { CHECKS, HOLDS } from './parse.js';
import { fill } from './fill.js';
import { boxesOf, cellsOf, touch, worth } from './resolve.js';

const SAFE = 0.12; // studs boxes may be into each other
const LEVEL = 0.5; // studs between the lowest and the highest foot

const inside = (copy, p) => {
  const m = copy.matrix;
  const d = [p[0] - m[3], p[1] - m[7], p[2] - m[11]];
  const q = [0, 1, 2].map((c) => m[c] * d[0] + m[4 + c] * d[1] + m[8 + c] * d[2]); // a turn: its inverse is it, laid down
  return [...copy.cells, ...copy.pieces].some((b) => b.at.every((v, i) => Math.abs(q[i] - v) < b.size[i] / 2 - SAFE));
};

const midOf = ({ corners }) => corners[0].map((v, i) => (v + corners[7][i]) / 2);
const pairOf = (a, b) => [a.part, b.part].sort().join();

export function check(rig, model, profile = null) {
  const out = [];
  const loud = (check, part) => part?.checks[check] ?? model.checks[check] ?? profile?.checks[check] ?? (CHECKS[check] <= model.level ? 'warn' : 'off');
  const say = (check, name, message, line = null) => {
    const part = model.parts.find((p) => p.name === name);
    const level = loud(check, part);
    if (level !== 'off') out.push({ check, level, part: name, message, line: line ?? part?.line });
  };
  for (const p of model.parts) {
    for (const m of new Set(p.layers.flatMap((l) => l.rows.join('').match(/[1-9]/g) || []))) {
      if (!model.parts.some((o) => o.on === p.name && o.marks.includes(m))) say('unused-mark', p.name, `nothing is on its mark ${m}`);
    }
    const missed = fill(rig.parts.find((o) => o.part === p.name).cells).missed;
    if (missed) say('unfilled', p.name, `${missed} of its free cells cannot be filled with what they may be`);
  }
  for (const v of model.variants) {
    for (const s of v.sets) if (!s.used) say('unused-variant', v.name, 'this is for nothing: no part it is given to, or that hangs on one', s.line);
  }
  const knows = (kind, word, part, line) => {
    const list = profile?.knows[kind];
    if (word && list && !list.includes(word)) say('word', part, `${profile.name} knows no ${kind} ${word} (${list.join(', ')})`, line);
  };
  if (model.profile && !profile) say('profile', model.name, `there is no profile ${model.profile} here`);
  knows('gait', model.gait, model.name);
  for (const p of model.parts) knows('role', p.role, p.name);
  for (const m of model.moves) for (const k of m.keys) for (const e of k.events) knows('event', e, m.name, k.line);
  if (model.bricks) {
    const [n, { min, max }] = [worth(rig), model.bricks.min === undefined ? { min: model.bricks, max: model.bricks } : model.bricks];
    if (n < min || n > max) say('bricks', model.parts[0].name, `the model is worth ${n} bricks, not ${min === max ? min : `${min} to ${max}`}`);
  }
  // Through what it hangs on, before it turns: held on to the far side of it, most often.
  const told = new Set();
  for (const a of rig.parts) {
    const b = rig.parts.find((o) => o.id === a.parent);
    const pair = b && pairOf(a, b);
    if (!b || told.has(pair)) continue;
    const mids = boxesOf({ ...a, matrix: a.frame }).map(midOf);
    if (mids.filter((p) => inside(b, p)).length * 2 <= mids.length) continue;
    told.add(pair);
    say('through', a.part, `as drawn, ${a.id} goes through ${b.id}: does it hold on to the right side of it?`);
  }
  for (const p of model.parts) {
    const free = p.joints.filter((j) => j.max > j.min).length;
    if (p.by && free > HOLDS[p.by]) say('hold', p.name, `held by ${p.by}, it can turn ${HOLDS[p.by]} ways, not ${free}`);
    // All its cells in one piece.
    const cells = cellsOf(p).filter((o) => o.c !== '@' && o.c !== 'o');
    const seen = [cells.shift()];
    for (const a of seen) {
      for (let n = cells.length - 1; n >= 0; n--) if (touch(a, cells[n])) seen.push(...cells.splice(n, 1));
    }
    if (cells.length) say('apart', p.name, `${cells.length} of its cells touch none of the others`);
  }
  // What is mirrored needs something to hold on to on the left too.
  for (const p of model.parts.filter((o) => o.mirror)) {
    const up = cellsOf(model.parts.find((o) => o.name === p.on)).filter((o) => o.c !== '@');
    const ends = Math.min(...up.map((o) => o.i)) + Math.max(...up.map((o) => o.i));
    for (const a of up.filter((o) => p.marks.includes(o.c))) {
      if (!up.some((b) => b.i === ends - a.i && b.k === a.k && b.y === a.y)) say('no-left', p.name, `nothing across from mark ${a.c} of ${p.on} to hold its left copy`);
    }
  }
  // Into one another at rest: what it hangs on, and the next to it there, may be.
  // Of each box, its middle and points near its corners. A part and its parent always meet
  // where it turns: for those two, before it does.
  const points = (p, matrix) => boxesOf({ ...p, matrix }).flatMap((box) => {
    const mid = midOf(box);
    return [mid, ...box.corners.map((c) => c.map((v, i) => mid[i] + (v - mid[i]) * 0.5))];
  });
  for (const a of rig.parts) {
    const [drawn, rest] = [points(a, a.frame), points(a, a.matrix)];
    for (const b of rig.parts) {
      const pair = pairOf(a, b);
      if (a === b || b.parent === a.id || told.has(pair) || !(a.parent === b.id ? drawn : rest).some((p) => inside(b, p))) continue;
      told.add(pair);
      say('overlap', a.part, a.parent === b.id ? `as drawn, ${a.id} goes into ${b.id}` : `at rest, ${a.id} goes into ${b.id}`);
    }
  }
  // Feet: the last part of each leg.
  const lowest = (p) => Math.min(...boxesOf(p).flatMap((b) => b.corners).map((c) => c[1]));
  const feet = rig.parts.filter((p) => p.role === 'leg' || p.role === 'foot').filter((p, _, all) => !all.some((o) => o.parent === p.id));
  if (feet.length) {
    const lows = feet.map(lowest);
    const rest = rig.parts.filter((p) => !feet.includes(p)).map(lowest);
    if (Math.min(...rest) < Math.min(...lows) - 0.01) say('feet', rig.parts[0].part, 'at rest, it does not stand on its feet');
    lows.forEach((v, i) => { if (v > Math.min(...lows) + LEVEL) say('feet', feet[i].part, `at rest, ${feet[i].id} is ${v.toFixed(1)} studs off the ground`); });
  }
  return out;
}
