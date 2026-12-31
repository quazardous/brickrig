// The tree, placed: every copy of every part, its cells, its joints and where it is at
// rest. Studs; x to the right of the drawing, y up, z to the front.

import { DIRS, BrickrigError } from './parse.js';
import { about, cross, flip, mean, move, put, times } from './matrix.js';

export const PLATE = 0.4; // studs
const fail = (part, message) => { throw new BrickrigError(`${part.name}: ${message}`, part.line); };
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

// The cells of a part as drawn: i to the right, k to the front, y and high in plates.
export function cellsOf(part) {
  const cells = [];
  let y = 0;
  for (const { high, rows } of part.layers) {
    rows.forEach((row, k) => [...row].forEach((c, i) => c !== '.' && cells.push({ c, i, k, y, high })));
    y += high;
  }
  return cells;
}
// Side by side on a layer, or one on the other.
export const touch = (a, b) => {
  const aside = Math.abs(a.i - b.i) + Math.abs(a.k - b.k);
  return aside ? aside === 1 && a.y === b.y : a.y + a.high === b.y || b.y + b.high === a.y;
};
const midOf = (o) => [o.i + 0.5, (o.y + o.high / 2) * PLATE, o.k + 0.5];

// Where it holds on, which way it goes from there, and its turning point: the middle of
// the faces between its `@` and its own cells.
function anchorOf(part, cells) {
  const at = cells.filter((o) => o.c === '@');
  if (!part.on) return at.length ? fail(part, 'it is on nothing, and has an @') : null;
  if (!at.length) fail(part, 'no @ says where it holds on');
  if (new Set(at.map((o) => o.y)).size > 1) fail(part, 'its @ are on several layers');
  const faces = [];
  for (const a of at) {
    for (const o of cells) {
      if (o.c === '@') continue;
      const [di, dk] = [o.i - a.i, o.k - a.k];
      const level = o.y === a.y;
      let way = null;
      if (level && Math.abs(di) + Math.abs(dk) === 1) way = di ? (di > 0 ? 'right' : 'left') : dk > 0 ? 'front' : 'back';
      else if (!di && !dk && o.y === a.y + a.high) way = 'up';
      else if (!di && !dk && o.y + o.high === a.y) way = 'down';
      if (way) faces.push({ way, at: midOf(a).map((v, n) => v + DIRS[way][n] * (n === 1 ? (a.high * PLATE) / 2 : 0.5)) });
    }
  }
  if (!faces.length) fail(part, 'its @ touches none of its cells');
  const { way } = faces[0];
  if (faces.some((f) => f.way !== way)) fail(part, 'its @ touches it on several sides');
  return { way, middle: mean(at.map(midOf)), pivot: mean(faces.map((f) => f.at)), high: at[0].high };
}

// The line each joint turns about, so that a positive angle is as told in SPEC.md.
function axisOf(kind, way) {
  if (kind === 'swing') return [0, -1, 0]; // clockwise as drawn
  const w = DIRS[way];
  if (kind === 'twist') return w;
  return cross(w, way === 'up' || way === 'down' ? DIRS.front : DIRS.up);
}

const named = (c, legend) => /[A-Za-z]/.test(c) || c in legend;

function groupsOf(part, cells, legend) {
  // Those of a letter that touch are one piece; so are those of a mark that has a legend.
  const left = new Set(cells.filter((o) => named(o.c, legend)));
  const pieces = [];
  for (const o of left) {
    const def = legend[o.c] ?? fail(part, `nothing says what ${o.c} is`);
    const group = [o];
    left.delete(o);
    for (const g of group) {
      for (const n of left) {
        if (n.c !== o.c || !touch(n, g)) continue;
        left.delete(n);
        group.push(n);
      }
    }
    pieces.push({ ...def, group });
  }
  return pieces;
}

export function resolve(model) {
  const known = new Map();
  const parts = [];
  for (const part of model.parts) {
    const cells = cellsOf(part);
    const solid = cells.filter((o) => o.c !== '@');
    if (!solid.length) fail(part, 'it has no cell');
    if (!part.on && known.size) fail(part, 'only the first part may be on nothing');
    const from = part.on && (known.get(part.on) ?? fail(part, `there is no ${part.on} before it`));
    const anchor = anchorOf(part, cells);
    const marks = new Map();
    for (const o of solid) if (/[1-9]/.test(o.c)) marks.set(o.c, [...(marks.get(o.c) || []), o]);
    for (const [m, list] of marks) if (new Set(list.map((o) => o.y)).size > 1) fail(part, `mark ${m} is on several layers`);
    const xs = solid.map((o) => o.i);
    // Its own frame: about its turning point; the root, in its middle, on the ground.
    const origin = anchor ? anchor.pivot : [(Math.min(...xs) + Math.max(...xs) + 1) / 2, 0, (Math.min(...solid.map((o) => o.k)) + Math.max(...solid.map((o) => o.k)) + 1) / 2];
    const own = (p) => p.map((v, i) => v - origin[i]);
    const legend = { ...model.legend, ...part.legend };
    const pieces = groupsOf(part, solid, legend);
    const body = {
      cells: solid.filter((o) => !named(o.c, legend)).map((o) => ({ at: own(midOf(o)), size: [1, o.high * PLATE, 1] })),
      pieces: pieces.map(({ group, ...p }) => {
        const lo = [0, 1, 2].map((n) => Math.min(...group.map((o) => [o.i, o.y * PLATE, o.k][n])));
        const hi = [0, 1, 2].map((n) => Math.max(...group.map((o) => [o.i + 1, (o.y + o.high) * PLATE, o.k + 1][n])));
        return { ...p, at: own(lo.map((v, n) => (v + hi[n]) / 2)), size: lo.map((v, n) => hi[n] - v) };
      }),
    };
    const joints = part.joints.map((j) => ({ ...j, axis: axisOf(j.kind, anchor?.way ?? 'up') }));
    if (!part.on && joints.length) fail(part, 'the first part has no joint');
    const info = { part, anchor, marks, own, copies: [] };
    known.set(part.name, info);
    const add = (o) => {
      const copy = { id: o.suffix ? `${part.name}:${o.suffix}` : part.name, part: part.name, role: part.role, by: part.by, color: part.color, joints, ...body, ...o };
      info.copies.push(copy);
      parts.push(copy);
    };
    if (!part.on) {
      add({ suffix: '', parent: null, mark: null, flipped: false, pivot: [0, 0, 0], frame: move([0, 0, 0]), matrix: move([0, 0, 0]) });
      continue;
    }
    for (const up of from.copies) {
      for (const m of part.marks) {
        const spots = from.marks.get(m) ?? fail(part, `${part.on} has no mark ${m}`);
        // `@` lies on the mark: level by the side that is held, else middle on middle.
        const spot = from.own(mean(spots.map(midOf)));
        const more = ((spots[0].high - anchor.high) * PLATE) / 2;
        const pivot = spot.map((v, n) => v + anchor.pivot[n] - anchor.middle[n] + (n === 1 ? more * DIRS[anchor.way][1] : 0));
        const matrix = (frame) => ['swing', 'lift', 'twist'].reduce((t, kind) => {
          const j = joints.find((o) => o.kind === kind);
          return j ? times(t, about(j.axis, j.rest)) : t;
        }, frame);
        const suffix = up.suffix + (part.marks.length > 1 ? m : '');
        const frame = times(up.matrix, move(pivot));
        const at = { parent: up.id, mark: m, pivot };
        if (!part.mirror) {
          add({ ...at, suffix, flipped: up.flipped, frame, matrix: matrix(frame) });
          continue;
        }
        if (up.flipped || !same(up.matrix.slice(0, 4), [1, 0, 0, up.matrix[3]])) fail(part, `${up.id} is not in the middle: nothing to mirror about`);
        const over = flip(-up.matrix[3]);
        const other = times(up.matrix, times(over, move(pivot)));
        add({ ...at, suffix: `${suffix}R`, flipped: false, frame, matrix: matrix(frame) });
        add({ ...at, suffix: `${suffix}L`, flipped: true, pivot: put(over, pivot), frame: other, matrix: matrix(other) });
      }
    }
  }
  // Its lowest point is on the ground.
  const low = Math.min(...parts.flatMap(cornersOf).map((p) => p[1]));
  const lift = move([0, -low, 0]);
  for (const p of parts) [p.frame, p.matrix] = [times(lift, p.frame), times(lift, p.matrix)];
  return { brickrig: model.version, name: model.name, info: model.info, gait: model.gait, parts, moves: movesOf(model, known) };
}

function movesOf(model, known) {
  return model.moves.map((m) => {
    let last = -1;
    for (const k of m.keys) {
      const no = (text) => { throw new BrickrigError(`${m.name}: ${text}`, k.line); };
      if (k.at <= last) no('its keys are not in order');
      last = k.at;
      for (const s of k.set) {
        const info = known.get(s.part) ?? no(`there is no ${s.part}`);
        if (s.copy && !info.copies.some((c) => c.suffix === s.copy)) no(`there is no ${s.part}:${s.copy}`);
        const j = info.part.joints.find((o) => o.kind === s.joint) ?? no(`${s.part} does not ${s.joint}`);
        if (s.to < j.min || s.to > j.max) no(`${s.part} ${s.joint} ${s.to} is out of ${j.min}..${j.max}`);
      }
    }
    return { name: m.name, seconds: m.seconds, keys: m.keys.map(({ line, ...k }) => k) };
  });
}

// The corners of every box of a copy, at rest, in the model.
export const boxesOf = (copy) => [...copy.cells, ...copy.pieces].map((b) => ({
  box: b, corners: [0, 1, 2, 3, 4, 5, 6, 7].map((n) => put(copy.matrix, b.at.map((v, i) => v + ((n >> i) & 1 ? 0.5 : -0.5) * b.size[i]))),
}));
const cornersOf = (copy) => boxesOf(copy).flatMap((b) => b.corners);
