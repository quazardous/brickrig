// Text to a tree, as written: nothing is placed yet (see resolve.js).

export const VERSION = '0.1';
export const JOINTS = ['swing', 'lift', 'twist'];
export const DIRS = { right: [1, 0, 0], left: [-1, 0, 0], up: [0, 1, 0], down: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1] };
// What holds a part, and how many ways it lets it turn.
export const HOLDS = { studs: 0, stud: 1, pin: 1, hinge: 1, clip: 1, ball: 3 };
const HEIGHT = { '=': 3, '-': 1 }; // of a layer, in plates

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

// `swing -35..35 rest 0`, `lift 30`: several may share a line.
function joints(list, line) {
  const out = [];
  while (list.length) {
    const kind = list.shift();
    if (!JOINTS.includes(kind)) fail(line, `"${kind}" is no joint (${JOINTS.join(', ')})`);
    const range = list.shift() ?? '';
    const [a, b] = range.split('..');
    const [min, max] = [number(a, line), number(b ?? a, line)];
    if (min > max) fail(line, `${kind}: ${min} is over ${max}`);
    let rest = Math.min(max, Math.max(min, 0));
    if (list[0] === 'rest') {
      list.shift();
      rest = number(list.shift(), line);
    }
    if (rest < min || rest > max) fail(line, `${kind}: rest ${rest} is out of ${min}..${max}`);
    out.push({ kind, min, max, rest });
  }
  return out;
}

// `K: 15070 points front studs up color 4`
function piece(text, line) {
  const [name, ...list] = words(text);
  if (!name) fail(line, 'a piece was expected after ":"');
  const out = { name, points: null, studs: 'up' };
  while (list.length) {
    const key = list.shift();
    const value = list.shift();
    if (key === 'points' || key === 'studs') {
      if (!DIRS[value]) fail(line, `${key}: "${value ?? ''}" is no direction (${Object.keys(DIRS).join(', ')})`);
      out[key] = value;
    } else if (key === 'color') out.color = number(value, line);
    else fail(line, `"${key}" says nothing of a piece (points, studs, color)`);
  }
  out.points ??= out.studs === 'front' || out.studs === 'back' ? 'down' : 'front';
  if (DIRS[out.points].some((v, i) => v && DIRS[out.studs][i])) fail(line, `a piece cannot point ${out.points} with its studs ${out.studs}`);
  return out;
}

function partHead(list, line) {
  const name = list.shift();
  if (!NAME.test(name ?? '')) fail(line, `"${name ?? ''}" cannot name a part`);
  const part = { name, line, on: null, marks: [], mirror: false, by: null, role: null, color: null, joints: [], legend: {}, layers: [] };
  while (list.length) {
    const key = list.shift();
    if (key === 'on') {
      part.on = list.shift() ?? fail(line, 'on what part?');
      while (/^[1-9]$/.test(list[0] ?? '')) part.marks.push(list.shift());
      if (!part.marks.length) fail(line, `on which mark of ${part.on}?`);
      if (new Set(part.marks).size < part.marks.length) fail(line, 'a mark is given twice');
    } else if (key === 'mirror') part.mirror = true;
    else if (key === 'by') {
      part.by = list.shift();
      if (!(part.by in HOLDS)) fail(line, `"${part.by ?? ''}" holds nothing (${Object.keys(HOLDS).join(', ')})`);
    } else fail(line, `"${key}" was not expected (on, mirror, by)`);
  }
  return part;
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
  const model = { version: VERSION, name: null, info: {}, gait: null, legend: {}, parts: [], moves: [] };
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
      } else fail(line, `"${what}" was not expected (brickrig, model, part, move)`);
      return;
    }
    const s = bare.trim();
    if (!block) fail(line, 'this belongs to nothing');
    const legend = s.match(/^([A-Za-z1-9]):\s*(.*)$/);
    if (legend && !block.keys) {
      (block === 'model' ? model : block).legend[legend[1]] = piece(legend[2], line);
      return;
    }
    if (block === 'model') {
      const [k, ...v] = words(s);
      if (k === 'gait') model.gait = v.join(' ');
      else model.info[k] = v.join(' ').replace(/^"(.*)"$/, '$1');
      return;
    }
    if (block.keys) {
      block.keys.push(key(s, line));
      return;
    }
    if (s in HEIGHT) {
      block.layers.push(layer = { high: HEIGHT[s], line, rows: [] });
      return;
    }
    if (layer) {
      if (!/^[.#@1-9A-Za-z]+$/.test(s)) fail(line, `"${s}" is no row of cells`);
      layer.rows.push(s);
      return;
    }
    const list = words(s);
    if (list[0] === 'role') block.role = list[1] ?? fail(line, 'what role?');
    else if (list[0] === 'color') block.color = number(list[1], line);
    else for (const j of joints(list, line)) {
      if (block.joints.some((o) => o.kind === j.kind)) fail(line, `${j.kind} is given twice`);
      block.joints.push(j);
    }
  });
  if (!model.name) fail(0, 'no model');
  if (!model.parts.length) fail(0, 'no part');
  return model;
}
