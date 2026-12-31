// Text to a tree, as written: nothing is placed yet (see resolve.js).

import { layersAt } from './drawing.js';

export const VERSION = '0.1';
export const JOINTS = ['swing', 'lift', 'twist'];
export const DIRS = { right: [1, 0, 0], left: [-1, 0, 0], up: [0, 1, 0], down: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1] };
// What holds a part, and how many ways it lets it turn.
export const HOLDS = { studs: 0, stud: 1, pin: 1, hinge: 1, clip: 1, ball: 3 };
// What a reader may look over: rules, by name; of those that take one, what sort of number or
// words comes after, and what it is if left out.
export const LEVELS = ['off', 'warn', 'error'];
export const RULES = {
  bricks: ['span', null], // what the model is to be worth
  roles: ['words', null], // the only ones there are
  gaits: ['words', null],
  events: ['words', null],
  'unused-variant': [], // no part it would change
  unfilled: [], // cells that cannot be what they may be
  'unused-mark': [], // nothing holds on to it
  through: ['number', 0.5], // which share of a part may be inside the one it holds on to
  overlap: ['number', 0.12], // studs parts may be into one another, at rest
  stand: ['number', 0.1], // studs from the lowest foot up to the rest
  feet: ['number', 0.5], // studs from the lowest to the highest
  base: [], // a claw whose flat side touches nothing
  blind: ['number', 2], // studs an eye sees ahead of it, at rest
  crossed: [], // a right copy that starts from the left
  apart: [], // cells of a part that touch none of the others
  'no-left': [], // nothing on the left for a mirrored part to hold on to
  hold: [], // more joints than what holds it allows
};
const HEIGHT = { '=': 3, '-': 1 }; // of a layer, in plates
const MOST = 200; // times
// What may differ from one copy to another: true, by so much.
const VARIES = { size: true, aim: true, swing: true, lift: true, twist: true, color: false };

export class BrickrigError extends Error {
  constructor(message, line) {
    super(line ? `line ${line}: ${message}` : message);
    this.line = line;
  }
}
const fail = (line, message) => { throw new BrickrigError(message, line); };

const NUMBER = /^-?\d+(\.\d+)?$/;
const NAME = /^[a-z][a-z0-9_]*$/i;
const number = (text, line) => (NUMBER.test(text ?? '') ? Number(text) : fail(line, `a number was expected, not "${text ?? ''}"`));
const words = (text) => text.trim().split(/\s+/).filter(Boolean);

const choice = (text, line, one) => {
  const list = (text ?? '').split('|');
  if (list.includes('')) fail(line, `something was expected, not "${text ?? ''}"`);
  return list.map((t) => (t === '*' ? t : one(t, line)));
};
const span = (text, line) => {
  const [a, b] = text.split('..').map((t) => number(t, line));
  if (b < a) fail(line, `${a} is over ${b}`);
  return b === undefined ? a : { min: a, max: b };
};
const direction = (text, line) => (DIRS[text] ? text : fail(line, `"${text}" is no direction (${Object.keys(DIRS).join(', ')})`));
// An LDraw code, #rrggbb, or a word for the host.
const color = (text, line) => (NUMBER.test(text) ? Number(text) : NAME.test(text) || /^#[0-9a-f]{6}$/i.test(text) ? text : fail(line, `"${text}" is no color`));
// `up 0.1 back 1`, to x, y, z.
function offset(list, line) {
  const out = [0, 0, 0];
  if (!DIRS[list[0]]) direction(list[0] ?? '', line);
  while (DIRS[list[0]]) {
    const d = DIRS[list.shift()];
    const n = number(list.shift(), line);
    d.forEach((v, i) => { out[i] += v * n; });
  }
  return out;
}

// `swing -35..35 rest 0`, `lift 30`, `lift 0|45|90`, `twist *`: several may share a line.
function joints(list, line) {
  const out = [];
  while (list.length) {
    const kind = list.shift();
    if (!JOINTS.includes(kind)) fail(line, `"${kind}" is no joint (${JOINTS.join(', ')})`);
    const said = list.shift() ?? '';
    const j = { kind };
    if (said === '*') [j.min, j.max] = [-180, 180];
    else if (said.includes('|')) {
      j.only = said.split('|').map((t) => number(t, line));
      [j.min, j.max] = [Math.min(...j.only), Math.max(...j.only)];
    } else {
      const s = span(said, line);
      [j.min, j.max] = s.max === undefined ? [s, s] : [s.min, s.max];
    }
    j.rest = Math.min(j.max, Math.max(j.min, 0));
    if (j.only && !j.only.includes(j.rest)) [j.rest] = j.only;
    while (list[0] === 'rest' || list[0] === 'step') j[list.shift()] = number(list.shift(), line);
    if (!allows(j, j.rest)) fail(line, `${kind}: rest ${j.rest} is out of ${said}`);
    out.push(j);
  }
  return out;
}
export const allows = (j, angle) => angle >= j.min && angle <= j.max && (!j.only || j.only.includes(angle));

// `K: 15070 points front studs up color 4`, `#: 3001|3003 color 4|14`, `1: A aim 45`
function piece(text, line) {
  const list = words(text);
  const out = { name: null, points: null, studs: ['up'], turn: [0], color: null, shift: [0, 0, 0], aim: [0], step: 0, size: [1, 1], lean: null };
  if (!list.length) fail(line, 'something was expected after ":"');
  if (!['points', 'studs', 'turn', 'color', 'shift', 'aim', 'step', 'size', 'lean'].includes(list[0])) out.name = choice(list.shift(), line, (t) => t);
  const every = (l) => (l.includes('*') ? [...new Set([...l.filter((v) => v !== '*'), ...Object.keys(DIRS)])] : l);
  while (list.length) {
    const key = list.shift();
    if (key === 'points' || key === 'studs') out[key] = every(choice(list.shift(), line, direction));
    else if (key === 'turn') out.turn = choice(list.shift(), line, span).map((t) => (t === '*' ? { min: -180, max: 180 } : t));
    else if (key === 'color') out.color = choice(list.shift(), line, color);
    else if (key === 'shift') out.shift = offset(list, line);
    else if (key === 'aim') out.aim = (list.shift() ?? '').split('|').map((t) => number(t, line));
    else if (key === 'size') out.size = sizes(list.shift(), line);
    else if (key === 'step') out.step = number(list.shift(), line);
    else if (key === 'lean') out.lean = { way: direction(list.shift(), line), angle: number(list.shift(), line) };
    else fail(line, `"${key}" says nothing of a piece (points, studs, turn, lean, color, shift, aim, step, size)`);
  }
  out.points ??= [out.studs[0] === 'front' || out.studs[0] === 'back' ? 'down' : 'front'];
  if (!out.points.some((p) => square(p, out.studs[0]))) fail(line, `a piece cannot point ${out.points[0]} with its studs ${out.studs[0]}`);
  if (out.lean && !square(out.lean.way, out.studs[0])) fail(line, `with its studs ${out.studs[0]}, a piece cannot lean ${out.lean.way}`);
  return out;
}
export const square = (a, b) => !DIRS[a].some((v, i) => v && DIRS[b][i]);

const apart = (text, line) => (number(text, line) < 0 ? fail(line, 'a gap is 0 or more: use shift') : Number(text));

const named = (text, line, what = 'a variant') => (NAME.test(text ?? '') ? text : fail(line, `"${text ?? ''}" cannot name ${what}`));

// `rule through warn 0.7, overlap off, roles arm leg`: only what is said.
function rules(text, line) {
  return Object.fromEntries(text.split(',').map(words).map(([name, ...list]) => {
    if (!RULES[name]) fail(line, `"${name ?? ''}" is no rule (${Object.keys(RULES).join(', ')})`);
    const [sort] = RULES[name];
    const out = {};
    if (LEVELS.includes(list[0])) out.level = list.shift();
    if (list.length) {
      if (!sort || (sort !== 'words' && list.length > 1)) fail(line, `"${list.join(' ')}" was not expected after ${name}`);
      out.value = sort === 'words' ? list : sort === 'span' ? span(list[0], line) : number(list[0], line);
    }
    return [name, out];
  }));
}
// Those told first, then the others over them. One that is named is a warning, unless told.
export function over(first, then) {
  const out = { ...first };
  for (const [name, said] of Object.entries(then)) out[name] = { level: 'warn', value: RULES[name][1], ...first[name], ...said };
  return out;
}

// `profile game`, then `with creative` and `rule …`: rules that go together, by a name.
export function parseProfile(text) {
  const out = { name: null, with: [], rules: {} };
  text.split(/\r?\n/).forEach((raw, i) => {
    const [k, ...v] = words(raw.replace(/;.*$/, ''));
    if (!k) return;
    if (k === 'profile' && !out.name) out.name = named(v[0], i + 1, 'a profile');
    else if (k === 'with') out.with.push(...v.map((n) => named(n, i + 1, 'a profile')));
    else if (k === 'rule') out.rules = over(out.rules, rules(v.join(' '), i + 1));
    else fail(i + 1, `"${k}" was not expected in a profile (with, rule)`);
  });
  if (!out.name) fail(1, 'a profile needs its name');
  return out;
}

// `6`, or `2..6`: by the size of the copy.
const times = (text, line) => {
  const [, a, b] = text.match(/^(\d+)(?:\.\.(\d+))?$/) ?? fail(line, `"${text}" is no number of times`);
  const out = { min: Number(a), max: Number(b ?? a) };
  if (out.max < Math.max(1, out.min) || out.max > MOST) fail(line, `"${text}": 1 to ${MOST} times`);
  return out;
};
// `1..0.3`, `0.5`: sizes, from the first to the last.
const sizes = (text, line) => {
  const [a, b] = (text ?? '').split('..').map((t) => number(t, line));
  if (a < 0 || b < 0) fail(line, 'a size is 0 or more');
  return [a, b ?? a];
};

// `#(##..*3)#`, cut in its motifs.
const rowOf = (text, line) => text.match(/\([^()]*\)|[^()]+|[()]/g).map((bit) => {
  const [, motif, count] = bit.match(/^\(([^*]+)\*([\d.]+)\)$/) ?? [null, bit, null];
  if (!/^[.#@1-9A-Za-z]+$/.test(motif)) fail(line, `"${text}" is no row of cells`);
  return { motif, count: count && times(count, line) };
});

function partHead(list, line) {
  const name = list.shift();
  if (!NAME.test(name ?? '')) fail(line, `"${name ?? ''}" cannot name a part`);
  const part = { name, line, on: null, chain: null, size: [1, 1], vary: {}, chance: 1, marks: [], variants: {}, use: [], mirror: false, side: null, by: null, role: null, color: null, rules: {}, gap: null, shift: [0, 0, 0], pivot: [0, 0, 0], joints: [], legend: {}, drawing: [] };
  while (list.length) {
    const key = list.shift();
    if (key === 'on') {
      part.on = list.shift() ?? fail(line, 'on what part?');
      while (/^[1-9](:|$)/.test(list[0] ?? '')) {
        const [mark, ...names] = list.shift().split(':');
        part.marks.push(mark);
        part.variants[mark] = names.map((r) => named(r, line));
      }
      if (!part.marks.length) fail(line, `on which mark of ${part.on}?`);
      if (/^x\d/.test(list[0] ?? '')) {
        part.chain = times(list.shift().slice(1), line);
        if (part.marks.length > 1) fail(line, 'what is repeated end to end goes on one mark');
      }
      if (new Set(part.marks).size < part.marks.length) fail(line, 'a mark is given twice');
    } else if (key === 'mirror') part.mirror = true;
    else if (key === 'left' || key === 'right') part.side = key === 'left' ? 'L' : 'R';
    else if (key === 'by') {
      part.by = list.shift();
      if (!(part.by in HOLDS)) fail(line, `"${part.by ?? ''}" holds nothing (${Object.keys(HOLDS).join(', ')})`);
    } else fail(line, `"${key}" was not expected (on, mirror, left, right, by)`);
  }
  return part;
}

// `aim 30`, `lift rest 20`, `tibia lift -80..0 rest -60`, `shift up 0.4`: of the part it is
// given to, or of one that hangs on it.
function setting(text, line) {
  const list = words(text);
  const part = ['aim', 'shift', ...JOINTS].includes(list[0]) ? null : list.shift();
  const what = list.shift();
  if (what === 'aim') return { part, line, what, to: number(list[0], line) };
  if (what === 'shift') return { part, line, what, to: offset(list, line) };
  if (!JOINTS.includes(what)) fail(line, `a variant sets aim, shift, ${JOINTS.join(', ')}`);
  if (list[0] === 'rest') return { part, line, what, rest: number(list[1], line) };
  return { part, line, what, to: joints([what, ...list], line)[0] };
}

// `0.4 jaw swing 40, head lift 20`, `1 rest`, `0.5 event hit`
function key(text, line) {
  const [, at, more] = text.match(/^(\S+)\s*(.*)$/);
  const time = number(at, line);
  if (time < 0 || time > 1) fail(line, 'a key is between 0 and 1');
  const out = { line, at: time, set: [], rest: false, events: [] };
  for (const bit of more.split(',').map(words)) {
    if (bit.length === 1 && bit[0] === 'rest') out.rest = true;
    else if (bit.length === 2 && bit[0] === 'event') out.events.push(bit[1]);
    else if (bit.length === 3 && JOINTS.includes(bit[1])) {
      const [part, copy] = bit[0].split(':');
      out.set.push({ part, copy: copy ?? null, joint: bit[1], to: number(bit[2], line) });
    } else fail(line, `"${bit.join(' ')}" is no key (part joint angle, event name, rest)`);
  }
  return out;
}

export function parse(text) {
  const model = { version: VERSION, name: null, profiles: [], rules: {}, color: null, gap: 0, alike: false, info: {}, gait: null, legend: {}, kinds: {}, variants: [], parts: [], moves: [] };
  let block = null; // 'model', a part or a move
  let layer = null;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    if (raw.includes('\t')) fail(line, 'a tab: use spaces');
    const bare = raw.replace(/;.*$/, '').trimEnd();
    if (!bare.trim()) return;
    if (!/^\s/.test(bare)) {
      layer = null;
      const list = words(bare);
      const what = list.shift();
      if (what === 'brickrig') {
        if (list[0] !== VERSION) fail(line, `version ${list[0]} is not known (${VERSION})`);
      } else if (what === 'model') {
        if (model.name) fail(line, 'one model to a file');
        if (!NAME.test(list[0] ?? '')) fail(line, 'the model needs a name');
        model.name = list[0];
        block = 'model';
      } else if (what === 'part') {
        block = partHead(list, line);
        if (model.parts.some((p) => p.name === block.name)) fail(line, `there is a ${block.name} already`);
        model.parts.push(block);
      } else if (what === 'move') {
        if (!NAME.test(list[0] ?? '')) fail(line, 'the move needs a name');
        block = { name: list[0], line, seconds: list[1] ? number(list[1].replace(/s$/, ''), line) : 1, keys: [] };
        model.moves.push(block);
      } else if (what === 'variant') {
        block = { name: named(list[0], line), line, sets: [] };
        if (model.variants.some((r) => r.name === block.name)) fail(line, `there is a variant ${block.name} already`);
        model.variants.push(block);
      } else fail(line, `"${what}" was not expected (brickrig, model, variant, part, move)`);
      return;
    }
    const s = bare.trim();
    if (!block) fail(line, 'this belongs to nothing');
    if (block.sets) {
      block.sets.push(setting(s, line));
      return;
    }
    const legend = s.match(/^([A-Za-z1-9#]):\s*(.*)$/);
    if (legend && !block.keys) {
      if (legend[1] === 'o') fail(line, 'o is a turning point: take another letter');
      (block === 'model' ? model : block).legend[legend[1]] = piece(legend[2], line);
      return;
    }
    if (block === 'model') {
      const [k, ...v] = words(s);
      if (k === 'rule') model.rules = over(model.rules, rules(v.join(' '), line));
      else if (k === 'kind') model.kinds[named(v[0], line, 'a kind of piece')] = choice(v[1] ?? fail(line, `${v[0]}: of which pieces?`), line, (t) => t);
      else if (k === 'gap') model.gap = apart(v[0], line);
      else if (k === 'vary') model.alike = v.join(' ') === 'color' || fail(line, 'for the whole model, only its color varies');
      else if (k === 'gait') model.gait = v.join(' ');
      else if (k === 'profile') model.profiles.push(...v.map((n) => named(n, line, 'a profile')));
      else if (k === 'color') model.color = choice(v[0], line, color);
      else if (k === 'build') fail(line, 'build is now a profile: "profile creative" for free, "profile real" for real');
      else model.info[k] = v.join(' ').replace(/^"(.*)"$/, '$1');
      return;
    }
    if (block.keys) {
      block.keys.push(key(s, line));
      return;
    }
    const [, high, count] = s.match(/^([=-])(?:\s+x(\S+))?$/) ?? [];
    if (high) {
      layer = { high: HEIGHT[high], line, rows: [] };
      block.drawing.push(count ? { list: [layer], count: times(count, line) } : layer);
      return;
    }
    const [, last, more] = s.match(/^repeat\s+(\d+)\s+x(\S+)$/) ?? [];
    if (last) {
      if (!Number(last) || Number(last) > block.drawing.length) fail(line, `there are not ${last} layers to repeat`);
      block.drawing.push({ list: block.drawing.splice(-Number(last)), count: times(more, line) });
      layer = null;
      return;
    }
    if (layer) {
      const [, cells, deep] = s.match(/^(\S+?)(?:\s+x(\S+))?$/) ?? fail(line, `"${s}" is no row of cells`);
      layer.rows.push({ bits: rowOf(cells, line), deep: deep ? times(deep, line) : null });
      return;
    }
    const list = words(s);
    if (list[0] === 'rule') Object.assign(block.rules, rules(list.slice(1).join(' '), line));
    else if (list[0] === 'role') block.role = list[1] ?? fail(line, 'what role?');
    else if (list[0] === 'use') block.use.push(...list.slice(1).map((r) => named(r, line)));
    else if (list[0] === 'size') block.size = sizes(list[1], line);
    else if (list[0] === 'chance') {
      block.chance = number(list[1], line);
      if (block.chance < 0 || block.chance > 1) fail(line, 'a chance is between 0 and 1');
    } else if (list[0] === 'vary') {
      for (const [what, by, ...more] of s.slice(4).split(',').map(words)) {
        if (!(what in VARIES) || more.length || (by === undefined) === VARIES[what]) fail(line, `"${[what, by].join(' ').trim()}": what varies is size, aim, swing, lift or twist, by so much, or color`);
        block.vary[what] = VARIES[what] ? Math.abs(number(by, line)) : 1;
      }
    } else if (list[0] === 'gap') block.gap = apart(list[1], line);
    else if (list[0] === 'color') block.color = choice(list[1], line, color);
    else if (list[0] === 'shift' || list[0] === 'pivot') {
      const what = list.shift();
      block[what] = offset(list, line);
      if (list.length) fail(line, `"${list[0]}" was not expected after ${what}`);
    }
    else for (const j of joints(list, line)) {
      if (block.joints.some((o) => o.kind === j.kind)) fail(line, `${j.kind} is given twice`);
      block.joints.push(j);
    }
  });
  for (const p of model.parts) p.layers = layersAt(p.drawing, 1);
  if (!model.name) fail(0, 'no model');
  if (!model.parts.length) fail(0, 'no part');
  return model;
}
