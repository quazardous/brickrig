// The tree, placed: every copy of every part, its cells, its joints and where it is at
// rest. Studs; x to the right of the drawing, y up, z to the front.

import { around, luck } from './chance.js';
import { along, countAt, layersAt } from './drawing.js';
import { DIRS, BrickrigError, allows } from './parse.js';
import { KIND } from './pieces.js';
import { about, cross, flip, mean, move, put, times } from './matrix.js';

export const PLATE = 0.4; // studs
const fail = (part, message) => { throw new BrickrigError(`${part.name}: ${message}`, part.line); };

// The cells of a part as drawn: i to the right, k to the front, y and high in plates.
export function cellsOf(part) {
  const cells = [];
  let y = 0;
  for (const { high, rows, tags } of part.layers) {
    rows.forEach((row, k) => [...row].forEach((c, i) => c !== '.' && cells.push({ c, i, k, y, high, tag: tags[k][i] })));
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

// Where it holds on, which way it goes from there, and its turning point: its `o`, or else
// the middle of the faces between its `@` and its own cells.
function anchorOf(part, cells) {
  const [at, turns] = ['@', 'o'].map((c) => cells.filter((o) => o.c === c));
  if (!part.on) return at.length || turns.length ? fail(part, 'it is on nothing, and has an @ or an o') : null;
  if (!at.length) fail(part, 'no @ says where it holds on: put one where it meets the mark (in a layer of its own under the part, if it stands on it)');
  if (new Set(at.map((o) => o.y)).size > 1) fail(part, 'its @ are on several layers');
  const middle = mean(at.map(midOf));
  const own = cells.filter((o) => o.c !== '@' && o.c !== 'o');
  const faces = [];
  for (const a of at) {
    for (const o of turns.length ? turns : own) {
      const aside = Math.abs(o.i - a.i) + Math.abs(o.k - a.k);
      if (!touch(a, o)) continue;
      const way = aside ? wayOf([o.i - a.i, 0, o.k - a.k]) : o.y > a.y ? 'up' : 'down';
      faces.push({ way, at: faceOf(a, way) });
    }
  }
  // Where it does not touch, or on several sides: towards most of it.
  const way = faces.length && faces.every((f) => f.way === faces[0].way) ? faces[0].way : wayOf(mean(own.map(midOf)).map((v, i) => v - middle[i]));
  if (!way) fail(part, 'nothing tells which way it goes from its @');
  const facing = faces.filter((f) => f.way === way);
  const pivot = turns.length ? mean(turns.map(midOf)) : mean(facing.length ? facing.map((f) => f.at) : at.map((a) => faceOf(a, way)));
  return { way, middle, pivot, high: at[0].high };
}
const faceOf = (a, way) => midOf(a).map((v, n) => v + DIRS[way][n] * (n === 1 ? (a.high * PLATE) / 2 : 0.5));
function wayOf(d) {
  const n = d.map(Math.abs);
  const far = Math.max(...n);
  return far < 1e-6 ? null : Object.keys(DIRS).find((k) => DIRS[k].some((v, i) => v * d[i] === far));
}

// The line each joint turns about, so that a positive angle is as told in SPEC.md.
function axisOf(kind, way) {
  if (kind === 'swing') return [0, -1, 0]; // clockwise as drawn
  const w = DIRS[way];
  if (kind === 'twist') return w;
  return cross(w, way === 'up' || way === 'down' ? DIRS.front : DIRS.up);
}

// Names of kinds, as the pieces they are; which kind is wanted.
function named(list, kinds) {
  const name = [...new Set(list.flatMap((n) => kinds[n] ?? [n]))];
  const kind = list.find((n) => kinds[n]) ?? Object.keys(kinds).find((k) => kinds[k].includes(list[0])) ?? null;
  return { name, kind };
}

// Each cell, with what the legend says of it: `1: A` is one of A's.
function readLegend(part, cells, legend, kinds) {
  for (const o of cells) {
    let def = legend[o.c];
    if (!def && /[A-Za-z]/.test(o.c)) fail(part, `nothing says what ${o.c} is`);
    [o.aim, o.step, o.taper] = [def?.aim ?? [0], def?.step ?? 0, def?.size ?? [1, 1]];
    o.key = o.c;
    if (/[1-9]/.test(o.c) && def?.name?.length === 1 && legend[def.name[0]]) [o.key] = def.name;
    def = legend[o.key];
    o.free = !def?.name || o.key === '#' || (def.name[0] === '*' && def.name.length === 1);
    o.def = o.free && !def?.name ? { ...legend['#'], ...(def?.color && { color: def.color }) } : def;
    if (o.def?.name) o.def = { ...o.def, ...named(o.def.name, kinds) };
  }
}

function groupsOf(cells) {
  // Those of a letter that touch are one piece; so are those of a mark that has one.
  const left = new Set(cells.filter((o) => !o.free));
  const pieces = [];
  for (const o of left) {
    const group = [o];
    left.delete(o);
    for (const g of group) {
      for (const n of left) {
        if (o.def.kind || n.key !== o.key || n.tag !== o.tag || !touch(n, g)) continue; // of a kind: each its own
        left.delete(n);
        group.push(n);
      }
    }
    const { aim, step, size, ...def } = o.def;
    pieces.push({ ...def, group });
  }
  return pieces;
}

// Where a part goes on that mark: once in each repetition it is drawn in, and once for each
// way its legend aims it.
function placesOf(part, cells, m) {
  const by = new Map();
  for (const o of cells) if (o.c === m) by.set(o.tag, [...(by.get(o.tag) || []), o]);
  return [...by.values()].flatMap((spots, n, all) => {
    if (new Set(spots.map((o) => o.y)).size > 1) fail(part, `mark ${m} is on several layers`);
    return spots[0].aim.map((a) => ({ spots, aim: a + n * spots[0].step, size: along(spots[0].taper, n, all.length) }));
  });
}

// What the variants a copy is of set of it: those given to what it hangs on say so by its
// name. The last one told wins.
function varied(part, joints, above, own) {
  const out = { aim: 0, shift: part.shift, joints };
  for (const [list, mine] of [[above, false], [own, true]]) {
    for (const s of list.flatMap((v) => v.sets)) {
      if (s.part !== part.name && !(mine && !s.part)) continue;
      s.used = true;
      if (s.what === 'aim') out.aim = s.to;
      else if (s.what === 'shift') out.shift = part.shift.map((v, i) => v + s.to[i]);
      else {
        const j = out.joints.find((o) => o.kind === s.what);
        if (!s.to && !j) fail(part, `a variant sets its ${s.what}, that it has not`);
        const to = s.to ? { ...s.to, axis: j?.axis ?? null } : { ...j, rest: s.rest };
        if (!allows(to, to.rest)) fail(part, `a variant sets its ${s.what} at ${s.rest}, out of ${j.min}..${j.max}`);
        out.joints = [...out.joints.filter((o) => o !== j), to];
      }
    }
  }
  return out;
}

// A part drawn at a size: its cells, pieces and marks, in its own frame. null: nothing is
// left of it.
function shapeOf(model, part, size) {
  const look = (own) => own ?? part.color ?? model.color;
  const layers = layersAt(part.drawing, size);
  const cells = cellsOf({ layers });
  const solid = cells.filter((o) => o.c !== '@' && o.c !== 'o');
  if (!solid.length) return null;
  const anchor = anchorOf(part, cells);
  const xs = solid.map((o) => o.i);
  const across = (Math.min(...xs) + Math.max(...xs) + 1) / 2; // what is mirrored on it is so about this
  // Half the gap to its parent, before its turning point, and as much after.
  const gap = !anchor || layers.some((l) => l.rows.some((r) => r.includes('o'))) ? 0 : part.gap ?? (part.joints.length ? model.gap : 0);
  const half = anchor ? DIRS[anchor.way].map((v) => (v * gap) / 2) : [0, 0, 0];
  // Its own frame: about its turning point; the root, in its middle, on the ground.
  const origin = anchor ? anchor.pivot.map((v, i) => v + part.pivot[i] - half[i]) : [across, 0, (Math.min(...solid.map((o) => o.k)) + Math.max(...solid.map((o) => o.k)) + 1) / 2];
  const own = (p) => p.map((v, i) => v - origin[i]);
  readLegend(part, solid, { ...model.legend, ...part.legend }, { ...KIND, ...model.kinds });
  const marks = new Map([...new Set(solid.map((o) => o.c))].filter((c) => /[1-9]/.test(c)).map((m) => [m, placesOf(part, solid, m)]));
  return {
    anchor,
    marks,
    own,
    half,
    across: across - origin[0],
    body: {
      cells: solid.filter((o) => o.free).map((o) => ({ at: own(midOf(o)), size: [1, o.high * PLATE, 1], only: o.def?.name ?? null, color: look(o.def?.color) })),
      pieces: groupsOf(solid).map(({ group, ...p }) => {
        const lo = [0, 1, 2].map((n) => Math.min(...group.map((o) => [o.i, o.y * PLATE, o.k][n])));
        const hi = [0, 1, 2].map((n) => Math.max(...group.map((o) => [o.i + 1, (o.y + o.high) * PLATE, o.k + 1][n])));
        return { ...p, color: look(p.color), at: own(lo.map((v, n) => (v + hi[n]) / 2)), size: lo.map((v, n) => hi[n] - v) };
      }),
    },
  };
}

const turned = (frame, joints) => ['swing', 'lift', 'twist'].reduce((t, kind) => {
  const j = joints.find((o) => o.kind === kind);
  return j ? times(t, about(j.axis, j.rest)) : t;
}, frame);

// size: 1 as drawn, less for a small one. seed: which one of its kind it is; null, as drawn.
export function resolve(model, { size: whole = 1, seed = null } = {}) {
  const drawn = whole === 1 && seed === null;
  const variantsOf = (part, names) => names.map((n) => model.variants.find((r) => r.name === n) ?? fail(part, `there is no variant ${n}`));
  const known = new Map();
  const parts = [];
  for (const part of model.parts) {
    if (!part.on && known.size) fail(part, 'only the first part may be on nothing');
    const from = part.on && (known.get(part.on) ?? fail(part, `there is no ${part.on} before it`));
    const shapes = new Map();
    const shape = (size) => {
      const key = size.toFixed(3);
      if (!shapes.has(key)) shapes.set(key, shapeOf(model, part, size));
      return shapes.get(key);
    };
    if (!shape(1)) fail(part, 'it has no cell');
    // By chance, so much more or less of that for that copy.
    const differs = (what, key) => (seed === null || !part.vary[what] ? 0 : around(part.vary[what], seed, key, what));
    const sizeOf = (size, key) => Math.max(0, size * (1 + differs('size', key)));
    const jointsOf = (joints, way, key) => joints.map((j) => {
      const by = j.only ? 0 : differs(j.kind, key);
      const rest = j.min === j.max ? j.rest + by : Math.min(j.max, Math.max(j.min, j.rest + by));
      return { ...j, ...(j.min === j.max && { min: rest, max: rest }), rest, axis: j.axis ?? axisOf(j.kind, way) };
    });
    // One of the colors told, all over it.
    const painted = (body, key) => {
      if (seed === null || !(part.vary.color || model.alike)) return body;
      const n = luck(seed, part.vary.color ? key : '', 'color');
      const one = (list) => list.map((b) => ({ ...b, color: b.color?.length > 1 ? [b.color[Math.floor(n * b.color.length)]] : b.color }));
      return { cells: one(body.cells), pieces: one(body.pieces) };
    };
    const info = { part, shape: shape(1), copies: [] };
    known.set(part.name, info);
    const add = ({ stem, link, first, of, base, shape, key, ...o }) => {
      if (part.side && o.suffix.match(/[RL]/)?.[0] !== part.side) return;
      const copy = { id: o.suffix ? `${part.name}:${o.suffix}` : part.name, part: part.name, role: part.role, by: part.by, ...painted(shape.body, key), ...o };
      info.copies.push({ ...copy, stem, link, first, of, base, shape, key });
      parts.push(copy);
    };
    if (!part.on) {
      const frame = move([0, 0, 0]);
      const own = variantsOf(part, part.use);
      const size = sizeOf(whole * part.size[0], part.name);
      const joints = jointsOf(varied(part, part.joints, [], own).joints, 'up', part.name);
      add({ suffix: '', stem: '', link: 1, of: 1, base: size, size, key: part.name, first: part.name, shape: shape(size) ?? fail(part, `at size ${size}, nothing is left of it`), parent: null, mark: null, flipped: false, pivot: [0, 0, 0], aim: 0, variants: own, joints, frame, matrix: turned(frame, joints) });
      continue;
    }
    // On that mark of that copy; link: how many of it there are up to there, end to end.
    const hang = (up, m, link) => {
      const own = variantsOf(part, [...part.use, ...part.variants[m]]);
      const set = varied(part, part.joints, up.variants, own);
      const places = up.shape.marks.get(m);
      if (!places) {
        // A mark that is not there at that size, or not at all.
        if (!(link > 1 ? info : from).shape.marks.has(m)) fail(part, `${up.part} has no mark ${m}`);
        return;
      }
      places.forEach(({ spots, aim: turn, size: share }, n) => {
        const stem = `${link > 1 ? up.stem : up.suffix}${part.marks.length > 1 ? m : ''}${places.length > 1 ? `.${n + 1}` : ''}`;
        for (const side of part.mirror && link === 1 ? ['R', 'L'] : ['']) {
          // Its name for chance: the same whatever the size, and however long what it is at the end of.
          const key = link > 1 ? `${up.first}x${link}` : `${m === from.part.marks[0] ? up.first : up.key}/${part.name}${m}.${n}${side}`;
          if (seed !== null && link === 1 && luck(seed, key, 'chance') >= part.chance) continue;
          const base = link > 1 ? up.base * share : sizeOf(up.size * share, key);
          const of = link > 1 ? up.of : part.chain ? countAt(part.chain, base) : 1;
          const size = base * along(part.size, link - 1, of);
          const it = link <= of && shape(size);
          if (!it) continue;
          const { anchor, half } = it;
          // `@` lies on the mark: level by the side that is held, else middle on middle.
          const spot = up.shape.own(mean(spots.map(midOf)));
          const more = ((spots[0].high - anchor.high) * PLATE) / 2;
          const at = anchor.pivot.map((v, n) => v - anchor.middle[n] + half[n] + set.shift[n] + (n === 1 ? more * DIRS[anchor.way][1] : 0));
          const aim = turn + (link > 1 ? 0 : set.aim) + differs('aim', key);
          const about0 = about([0, -1, 0], aim); // all of it, about the mark
          const pivot = put(about0, at).map((v, n) => v + spot[n] + put(about0, part.pivot)[n]);
          const placed = times(move(pivot), about0);
          const over = side === 'L' && flip(up.shape.across);
          const frame = times(up.matrix, over ? times(over, placed) : placed);
          const joints = jointsOf(set.joints, anchor.way, key);
          const variants = link > 1 ? up.variants : [...up.variants, ...own];
          add({ parent: up.id, mark: m, pivot: over ? put(over, pivot) : pivot, aim, variants, joints, stem: stem + side, link, first: link > 1 ? up.first : key, of, base, size, key, shape: it, suffix: part.chain ? `${stem}${side}x${link}` : stem + side, flipped: up.flipped !== !!over, frame, matrix: turned(frame, joints) });
        }
      });
    };
    for (const up of from.copies) {
      // Of what goes end to end, that mark holds the next one: only the last has it free.
      for (const m of part.marks) if (up.link === up.of || m !== from.part.marks[0]) hang(up, m, 1);
    }
    for (let link = 2; link <= (part.chain?.max ?? 1); link++) for (const up of info.copies.filter((c) => c.link === link - 1)) hang(up, part.marks[0], link);
    if (drawn && !info.copies.length) fail(part, `none of it is on that side: neither it nor ${part.on} is mirrored`);
  }
  // Its lowest point is on the ground.
  const low = Math.min(...parts.flatMap(cornersOf).map((p) => p[1]));
  const lift = move([0, -low, 0]);
  for (const p of parts) [p.frame, p.matrix] = [times(lift, p.frame), times(lift, p.matrix)];
  return { brickrig: model.version, name: model.name, info: model.info, gait: model.gait, parts: parts.map((p) => ({ ...p, variants: p.variants.map((r) => r.name) })), moves: movesOf(model, known, drawn) };
}

function movesOf(model, known, drawn) {
  return model.moves.map((m) => {
    let last = -1;
    for (const k of m.keys) {
      const no = (text) => { throw new BrickrigError(`${m.name}: ${text}`, k.line); };
      if (k.at <= last) no('its keys are not in order');
      last = k.at;
      for (const s of k.set) {
        const info = known.get(s.part) ?? no(`there is no ${s.part}`);
        if (!drawn) continue; // looked over as it is drawn: not all of it may be there now
        if (s.copy && !info.copies.some((c) => c.suffix === s.copy)) no(`there is no ${s.part}:${s.copy}`);
        const j = info.copies.filter((c) => !s.copy || c.suffix === s.copy).flatMap((c) => c.joints).filter((o) => o.kind === s.joint);
        if (!j.length) no(`${s.part} does not ${s.joint}`);
        const off = j.find((o) => !allows(o, s.to));
        if (off) no(`${s.part} ${s.joint} ${s.to} is out of ${off.min}..${off.max}`);
      }
    }
    return { name: m.name, seconds: m.seconds, keys: m.keys.map(({ line, ...k }) => k) };
  });
}

// The angle a piece is turned by where the reader is left to choose: the first told.
export const turnOf = ([t]) => (typeof t === 'number' ? t : Math.min(t.max, Math.max(t.min, 0)));

// What it is worth in 1x1 bricks; a plate is a third of one.
export const worth = (rig) => Math.round(rig.parts.flatMap((p) => [...p.cells, ...p.pieces]).reduce((s, b) => s + (b.size[0] * b.size[1] * b.size[2]) / 1.2, 0));

// How a piece leans: its studs go that way, its middle stays.
export const leaning = (p) => (p.lean ? about(cross(DIRS[p.studs[0]], DIRS[p.lean.way]), p.lean.angle) : null);

// The corners of every box of a copy, at rest, in the model.
export const boxesOf = (copy) => [...copy.cells, ...copy.pieces].map((box) => {
  const angle = box.turn ? turnOf(box.turn) : 0;
  const lean = leaning(box);
  let m = times(copy.matrix, move(box.at));
  if (lean) m = times(m, lean);
  if (angle) m = times(m, about(DIRS[box.studs[0]].map((v) => -v), angle));
  return { box, corners: [0, 1, 2, 3, 4, 5, 6, 7].map((n) => put(m, box.size.map((v, i) => ((n >> i) & 1 ? 0.5 : -0.5) * v))) };
});
const cornersOf = (copy) => boxesOf(copy).flatMap((b) => b.corners);
