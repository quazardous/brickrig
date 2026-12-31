// What reads well but may be a slip, or would not hold or stand if it were real: the rules of
// RULES (parse.js), as loud as the profiles, the model and the part have them.

import { DIRS, HOLDS, over } from './parse.js';
import { put } from './matrix.js';
import { fill } from './fill.js';
import { boxesOf, cellsOf, touch, worth } from './resolve.js';


const inside = (copy, p, safe) => {
  const m = copy.matrix;
  const d = [p[0] - m[3], p[1] - m[7], p[2] - m[11]];
  const q = [0, 1, 2].map((c) => m[c] * d[0] + m[4 + c] * d[1] + m[8 + c] * d[2]); // a turn: its inverse is it, laid down
  return [...copy.cells, ...copy.pieces].some((b) => b.at.every((v, i) => Math.abs(q[i] - v) < b.size[i] / 2 - safe));
};

const midOf = ({ corners }) => corners[0].map((v, i) => (v + corners[7][i]) / 2);
const pairOf = (a, b) => [a.part, b.part].sort().join();

export function check(rig, model, rules) {
  const out = [];
  // Of a part, or of the model: what a rule is to it, null if it is off.
  const of = (rule, name = null) => {
    const own = model.parts.find((p) => p.name === name)?.rules;
    const r = (own ? over(rules, own) : rules)[rule];
    return r && r.level !== 'off' ? r : null;
  };
  const say = (rule, name, message, line = null) => {
    const r = of(rule, name);
    if (r) out.push({ rule, level: r.level, part: name, message, line: line ?? model.parts.find((p) => p.name === name)?.line ?? 1 });
  };
  for (const p of model.parts) {
    for (const m of new Set(p.layers.flatMap((l) => l.rows.join('').match(/[1-9]/g) || []))) {
      if (!model.parts.some((o) => (o.on === p.name || (o === p && p.chain)) && o.marks.includes(m))) say('unused-mark', p.name, `nothing is on its mark ${m}`);
    }
    const missed = fill(rig.parts.find((o) => o.part === p.name)?.cells ?? []).missed;
    if (missed) say('unfilled', p.name, `${missed} of its free cells cannot be filled with what they may be`);
  }
  for (const v of model.variants) {
    for (const s of v.sets) if (!s.used) say('unused-variant', v.name, 'this is for nothing: no part it is given to, or that hangs on one', s.line);
  }
  const known = (rule, word, name, line) => {
    const list = of(rule, name)?.value;
    if (word && list && !list.includes(word)) say(rule, name, `${word} is not one of ${list.join(', ')}`, line);
  };
  known('gaits', model.gait, model.name);
  for (const p of model.parts) known('roles', p.role, p.name);
  for (const m of model.moves) for (const k of m.keys) for (const e of k.events) known('events', e, m.name, k.line);
  const asked = of('bricks')?.value ?? null;
  if (asked !== null) {
    const [n, { min, max }] = [worth(rig), typeof asked === 'number' ? { min: asked, max: asked } : asked];
    if (n < min || n > max) say('bricks', model.name, `it is worth ${n} bricks, not ${min === max ? min : `${min} to ${max}`}`);
  }
  // Through what it hangs on, before it turns: held on to the far side of it, most often.
  const told = new Set();
  for (const a of rig.parts) {
    const b = rig.parts.find((o) => o.id === a.parent);
    const pair = b && pairOf(a, b);
    if (!b || told.has(pair)) continue;
    const mids = boxesOf({ ...a, matrix: a.frame }).map(midOf);
    const r = of('through', a.part);
    if (!r || mids.filter((p) => inside(b, p, 0.1)).length <= mids.length * r.value) continue;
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
  // A right copy that starts from the left half: it goes through the body, and through the left one.
  for (const p of model.parts.filter((o) => o.mirror)) {
    const up = cellsOf(model.parts.find((o) => o.name === p.on)).filter((o) => o.c !== '@');
    const mid = (Math.min(...up.map((o) => o.i)) + Math.max(...up.map((o) => o.i))) / 2;
    for (const m of p.marks) {
      const on = up.filter((o) => o.c === m);
      if (on.reduce((t, o) => t + o.i - mid, 0) < -0.01) say('crossed', p.name, `mark ${m} of ${p.on} is on its left half: the two copies cross. Draw it on the right`);
    }
  }
  // A claw goes on from what is behind it: its flat side is against another cell, or where the part is held.
  for (const p of model.parts) {
    const { cells, pieces } = rig.parts.find((o) => o.part === p.name) ?? { pieces: [] };
    const bare = pieces.filter((k) => {
      // Behind it, or what it is clipped to.
      const by = [k.points, ...k.studs].flatMap((d, n) => (n ? [1, -1] : [-1]).map((s) => k.at.map((v, i) => v + s * DIRS[d][i] * (k.size[i] / 2 + 0.15))));
      const near = (b, more) => by.some((q) => b.at.every((v, i) => Math.abs(q[i] - v) < b.size[i] / 2 + more));
      return k.kind === 'claw' && !near({ at: [0, 0, 0], size: [1, 1, 1] }, 0.4) && ![...cells, ...pieces].some((b) => b !== k && near(b, 0));
    });
    if (bare.length) say('base', p.name, `${bare.length} of its claws point ${bare[0].points} with nothing behind them: they should go on from a cell`);
  }
  // An eye with something before it.
  for (const a of rig.parts) {
    const r = of('blind', a.part);
    if (!r || out.some((o) => o.rule === 'blind' && o.part === a.part)) continue;
    const sees = (e) => {
      for (let far = 0.2; far <= r.value; far += 0.2) {
        const p = put(a.matrix, e.at.map((v, i) => v + DIRS[e.points][i] * (e.size[i] / 2 + far)));
        const by = rig.parts.find((b) => inside(b, p, 0.05));
        if (by) return by.id;
      }
      return null;
    };
    const by = a.pieces.filter((e) => e.kind === 'eye').map(sees).find(Boolean);
    if (by) say('blind', a.part, `at rest, ${by} is before an eye of ${a.id}`);
  }
  // Into one another at rest: what it hangs on, and the next to it there, may be.
  // Of each box, its middle and points near its corners. A part and its parent always meet
  // where it turns: for those two, before it does.
  const points = (p, matrix) => boxesOf({ ...p, matrix }).flatMap((box) => {
    const mid = midOf(box);
    return [mid, ...box.corners.map((c) => c.map((v, i) => mid[i] + (v - mid[i]) * 0.5))];
  });
  for (const a of rig.parts) {
    const r = of('overlap', a.part);
    if (!r) continue;
    const [drawn, rest] = [points(a, a.frame), points(a, a.matrix)];
    for (const b of rig.parts) {
      const pair = pairOf(a, b);
      if (a === b || b.parent === a.id || told.has(pair) || !(a.parent === b.id ? drawn : rest).some((p) => inside(b, p, r.value))) continue;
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
    const low = Math.min(...rest);
    if (low - Math.min(...lows) < (of('stand')?.value ?? 0)) say('stand', rig.parts[0].part, `at rest, it does not stand on its feet: ${rig.parts.find((p) => !feet.includes(p) && lowest(p) === low).id} is on the ground, or almost`);
    lows.forEach((v, i) => { if (v > Math.min(...lows) + (of('feet', feet[i].part)?.value ?? 0)) say('feet', feet[i].part, `at rest, ${feet[i].id} is ${v.toFixed(1)} studs off the ground`); });
  }
  return out;
}
