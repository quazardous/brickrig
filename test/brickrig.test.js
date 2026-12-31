import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { poseOf, read, toLdraw, toSvg } from '../src/index.js';
import { put } from '../src/matrix.js';
import { compare } from './omr/compare.mjs';

const here = new URL('../examples/', import.meta.url);
const example = (name) => readFileSync(new URL(name, here), 'utf8');
const near = (a, b) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-6), `${a} is not ${b}`);
const byId = (rig, id) => rig.parts.find((p) => p.id === id);
const model = (text) => `brickrig 0.1\nmodel m\n${text}`;
const ROOT = 'part body\n  =\n  ###1\n  ###1\n';

for (const name of readdirSync(here).filter((f) => f.endsWith('.brickrig'))) {
  test(`${name} reads without a warning`, () => {
    const { rig, errors, warnings } = read(example(name));
    assert.deepEqual([errors, warnings], [[], []]);
    assert.match(toLdraw(rig), /\r\n1 \d+ /);
    assert.equal(toSvg(rig), example(name.replace('.brickrig', '.svg')));
  });
}

test('three marks, mirrored: six legs, and all that hangs on them', () => {
  const { rig } = read(example('ant.brickrig'));
  for (const part of ['coxa', 'femur', 'tibia']) assert.equal(rig.parts.filter((p) => p.part === part).length, 6);
  assert.equal(byId(rig, 'tibia:2L').parent, 'femur:2L');
});

test('the left copy is the right one, mirrored, at rest as drawn', () => {
  const { rig } = read(example('ant.brickrig'));
  const [r, l] = ['R', 'L'].map((s) => byId(rig, `tibia:3${s}`));
  r.cells.forEach((c, i) => {
    const [x, y, z] = put(r.matrix, c.at);
    near(put(l.matrix, l.cells[i].at), [-x, y, z]);
  });
});

test('a limb without an angle lies where it is drawn, against its mark', () => {
  const { rig } = read(model(`${ROOT}part arm on body 1\n  =\n  @##\n`));
  const arm = byId(rig, 'arm');
  near(put(arm.matrix, arm.cells[0].at), [2.5, 0.6, 0]);
});

test('joints turn the way they are told to', () => {
  const tip = (joint, drawing = '  =\n  @##') => {
    const { rig } = read(model(`${ROOT}part arm on body 1\n  ${joint}\n${drawing}\n`));
    const arm = byId(rig, 'arm');
    const [a, b] = [put(arm.frame, arm.cells.at(-1).at), put(arm.matrix, arm.cells.at(-1).at)];
    return b.map((v, i) => Math.round((v - a[i]) * 1000) / 1000);
  };
  assert.ok(tip('swing 30')[2] > 0.5); // to the front
  assert.ok(tip('lift 30')[1] > 0.5); // up
  assert.ok(tip('lift 30', '  =\n  @\n  #\n  #')[1] > 0.5);
  assert.ok(tip('lift 30', '  =\n  @\n  =\n  #\n  =\n  #')[2] > 0.5); // up it goes: to the front
  assert.deepEqual(tip('twist 30'), [0, 0, 0]);
});

test('a gap: as far from its parent, turning in the middle of it', () => {
  const at = (top, own) => {
    const { rig } = read(model(`  ${top}\n${ROOT}part arm on body 1\n  ${own}\n  =\n  @#\n`));
    return put(byId(rig, 'arm').matrix, byId(rig, 'arm').cells[0].at);
  };
  near(at('gap 1', 'lift 0'), [3.5, 0.6, 0]);
  near(at('gap 1', 'gap 0.5'), [3, 0.6, 0]);
  near(at('gap 1', 'role arm'), [2.5, 0.6, 0]); // nothing turns
  near(at('gap 1', 'swing 90'), [2.5, 0.6, 1]);
});

test('a plate lies on a brick, and hangs under it', () => {
  const on = read(model(`${ROOT}part cap on body 1\n  -\n  @\n  -\n  #\n`)).rig;
  assert.ok(Math.abs(put(byId(on, 'cap').matrix, byId(on, 'cap').cells[0].at)[1] - 1.4) < 1e-9);
  const under = read(model(`${ROOT}part foot on body 1\n  -\n  #\n  -\n  @\n`)).rig;
  assert.ok(Math.abs(put(under.parts[1].matrix, under.parts[1].cells[0].at)[1] - 0.2) < 1e-9);
});

test('a sideways piece looks out of its side, in LDraw too', () => {
  const { rig } = read(model('part body\n  S: 4070 studs right points front\n  =\n  #S\n'));
  const line = toLdraw(rig).split('\r\n').find((l) => l.endsWith('4070.dat')).split(' ').map(Number);
  near(line.slice(2, 5), [20, -12, 0]); // the middle of its right side
  near([line[6], line[9], line[12]].map((v) => -v), [1, 0, 0]); // its up, -y, goes right
});

test('no LDraw piece is ever mirrored', () => {
  for (const line of toLdraw(read(example('crab.brickrig')).rig).split('\r\n').filter((l) => l.startsWith('1 '))) {
    const [a, b, c, d, e, f, g, h, i] = line.split(' ').slice(5, 14).map(Number);
    assert.ok(Math.abs(a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) - 1) < 0.01, line);
  }
});

const errors = {
  'a variant that is not there': [`${ROOT}part arm on body 1:wide\n  =\n  @#\n`, /no variant wide/],
  'a variant past the limits': [`variant up\n  lift rest 50\n${ROOT}part arm on body 1:up\n  lift 0..20\n  =\n  @#\n`, /at 50, out of 0..20/],
  'what holds on to nothing': [`${ROOT}part arm on body 1\n  =\n  ##\n`, /line 7: arm: no @/],
  'a mark that is not there': [`${ROOT}part arm on body 2\n  =\n  @#\n`, /no mark 2/],
  'a parent that is not there': [`${ROOT}part arm on leg 1\n  =\n  @#\n`, /no leg before/],
  'a letter without a legend': ['part body\n  =\n  #K\n', /what K is/],
  'a rest out of its limits': [`${ROOT}part arm on body 1\n  lift 0..20 rest 30\n  =\n  @#\n`, /line 8: lift: rest 30/],
  'an @ in the middle of it': [`${ROOT}part arm on body 1\n  =\n  #@#\n`, /nothing tells which way/],
  'an angle that is not in the list': [`${ROOT}part arm on body 1\n  lift 0|45 rest 30\n  =\n  @#\n`, /rest 30/],
  'o for a piece': ['part body\n  o: 3005\n  =\n  #\n', /o is a turning point/],
  'a move past its limits': [`${ROOT}part arm on body 1\n  lift 0..20\n  =\n  @#\nmove up\n  0 arm lift 40\n`, /line \d+: up: arm lift 40 is out/],
};
for (const [name, [text, message]] of Object.entries(errors)) test(`refused: ${name}`, () => assert.throws(() => read(model(text)), message));

// All that is told of a text, errors first.
const all = (text, more) => {
  const { errors, warnings } = read(model(text), more);
  return [...errors, ...warnings];
};

const slips = {
  'a limb through its body': [`  profile tidy\npart body\n  =\n  1##\npart arm on body 1 mirror\n  =\n  @##\n`, /goes through body/],
  'a variant for nothing': [`variant wide\n  leg aim 30\n${ROOT}part arm on body 1:wide\n  =\n  @#\n`, /for nothing/],
  'a mark for nothing': [`  profile tidy\n${ROOT}`, /nothing is on its mark 1/],
  'cells that cannot be what they must': ['part body\n  #: 3001\n  =\n  ###\n', /3 of its free cells/],
};
for (const [name, [text, message]] of Object.entries(slips)) test(`warned of: ${name}`, () => assert.ok(all(text).some((w) => message.test(w.message))));

const warned = {
  'cells apart': ['part body\n  =\n  #.#\n', /touch none/],
  'a hinge that turns two ways': [`${ROOT}part arm on body 1 by hinge\n  lift 0..20 swing 0..20\n  =\n  @#\n`, /held by hinge/],
  'one part in another': [`${ROOT}part arm on body 1\n  =\n  @##\n  ###\n`, /goes into/],
  'nothing on the left': ['part body\n  =\n  .#1\n  ##.\npart arm on body 1 mirror\n  =\n  @#\n', /to hold its left copy/],
};
for (const [name, [text, message]] of Object.entries(warned)) {
  test(`only if it is to be real, warned of: ${name}`, () => {
    const told = (profile) => all(`  profile ${profile}\n${text}`).some((w) => message.test(w.message));
    assert.deepEqual([told('creative'), told('real')], [false, true]);
  });
}

for (const [ours, theirs, pieces] of [['scorpion', '7269-scorpion', 37], ['robot', '7910-robot', 25]]) {
  test(`${ours}: the real set, piece for piece`, () => {
    const got = compare(toLdraw(read(example(`${ours}.brickrig`)).rig), readFileSync(new URL(`omr/${theirs}.mpd`, import.meta.url), 'utf8'));
    assert.deepEqual({ ...got, off: Math.round(got.off * 100), turned: Math.round(got.turned * 100) }, { pieces, missing: [], extra: [], off: 0, turned: 0, color: 0 });
  });
}

test('free cells are filled with what they may be, crossed from a layer to the next', () => {
  const lines = (legend) => toLdraw(read(model(`part body\n  ${legend}\n  =\n  ####\n  ####\n  ####\n  ####\n  =\n  ####\n  ####\n  ####\n  ####\n`)).rig).split('\r\n').filter((l) => l[0] === '1');
  const two = lines('#: 3001 color red|blue');
  assert.equal(two.length, 4);
  assert.ok(two.every((l) => l.startsWith('1 4 ') && l.endsWith(' 3001.dat')));
  assert.notEqual(two[0].split(' ')[5], two[3].split(' ')[5]);
  assert.equal(lines('#: 3003').length, 8);
  assert.equal(lines('#: 3003|*').length, 8);
});

test('mirrored on what is itself on the left: two claws on each arm', () => {
  const { rig } = read(model(`${ROOT}part arm on body 1 mirror\n  =\n  @##\n  .#1\npart claw on arm 1 mirror\n  swing 20\n  =\n  @\n  #\n`));
  assert.deepEqual(rig.parts.filter((p) => p.part === 'claw').map((p) => p.id), ['claw:RR', 'claw:RL', 'claw:LR', 'claw:LL']);
});

const ARM = `${ROOT}part arm on body 1 mirror\n  lift 0..40\n  =\n  @##1\n`;
test('rules: how loud, and what they ask for, of the model or of one part', () => {
  const told = (head, own = '') => all(`  profile tidy\n  rule overlap off\n${head}${ROOT}part arm on body 1${own}\n  =\n  ##@1\n`).map((w) => `${w.level} ${w.rule} ${w.part}`);
  assert.deepEqual(told(''), ['warn unused-mark arm']);
  assert.deepEqual(told('  rule unused-mark error, overlap warn\n'), ['error unused-mark arm', 'warn overlap arm']);
  assert.deepEqual(told('  rule overlap warn 0.6\n', '\n  rule unused-mark off'), []);
  assert.throws(() => told('  rule nonsense off\n'), /no rule/);
  assert.throws(() => told('  rule apart loud\n'), /not expected/);
});

test('profiles: they add up, the model and its parts go before', () => {
  const wide = 'profile wide\n  with tidy\n  rule bricks 5\n  rule unused-mark off\n  rule roles wing\n';
  const text = `${ROOT}part arm on body 1\n  role arm\n  =\n  @#1\n`;
  const told = (head, more) => all(`${head}${text}`, { profiles: { wide }, ...more }).map((w) => w.rule);
  assert.deepEqual(told('  profile creative wide\n'), ['roles', 'bricks']);
  assert.deepEqual(told('  profile wide\n  rule bricks 9..11, roles arm\n'), []);
  assert.deepEqual(told('  profile wide tidy\n', { use: ['tidy'] }), ['unused-mark']);
  assert.match(all(`  profile nobody\n${text}`)[0].message, /no profile nobody/);
});

test('an error is told apart from a warning', () => {
  const { errors, warnings } = read(model('  profile real\n  rule unused-mark warn, apart error\npart body\n  =\n  1.#\n'));
  assert.deepEqual([errors, warnings].map((l) => l.map((t) => t.rule)), [['apart'], ['unused-mark']]);
});

test('left, right: that copy only, and what hangs on it', () => {
  const ids = (text) => read(model(text)).rig.parts.map((p) => p.id);
  assert.deepEqual(ids(`${ARM}part big on arm 1 right\n  =\n  @##\npart small on arm 1 left\n  =\n  @#1\npart nail on small 1\n  =\n  @#\n`), ['body', 'arm:R', 'arm:L', 'big:R', 'small:L', 'nail:L']);
  assert.throws(() => read(model(`${ROOT}part arm on body 1 left\n  =\n  @#\n`)), /on that side/);
});

test('bricks: what it is to be worth', () => {
  const told = (n) => all(`  rule bricks ${n}\n${ROOT}part arm on body 1\n  =\n  @##\n`).map((w) => w.message);
  assert.deepEqual([told('10'), told('9..12')], [[], []]);
  assert.match(told('12..14')[0], /worth 10 bricks, not 12 to 14/);
});

test('a pose: as at rest with nothing set, turned between two keys, and what hangs on it follows', () => {
  const { rig } = read(model(`${ARM}part hand on arm 1\n  =\n  @#\nmove up\n  0 rest\n  0.5 arm lift 40\n`));
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  const at = (t) => poseOf(rig, 'up', t).parts;
  at(0).forEach((p, i) => assert.ok(near(p.matrix, rig.parts[i].matrix), p.id));
  const sine = (t) => at(t).find((p) => p.id === 'hand:R').matrix[4];
  assert.ok(Math.abs(sine(0.25) - Math.sin(Math.PI / 9)) < 1e-9 && Math.abs(sine(1) - Math.sin((2 * Math.PI) / 9)) < 1e-9);
  assert.throws(() => poseOf(rig, 'down'), /no move down/);
});

test('variants: on a mark, for what hangs on it, mirrored; the last one wins', () => {
  const { rig } = read(model('variant front\n  aim 30\n  foot lift rest -40\nvariant bent\n  lift rest 10\npart body\n  =\n  ##1\n  ##2\npart leg on body 1 2:front mirror\n  use bent\n  lift 0..45\n  =\n  @#1\npart foot on leg 1\n  lift -80..0 rest -20\n  =\n  @#\n'));
  const of = (id) => rig.parts.find((p) => p.id === id);
  assert.deepEqual(['leg:1R', 'leg:2R', 'leg:2L'].map((id) => [of(id).aim, of(id).joints[0].rest]), [[0, 10], [30, 10], [30, 10]]);
  assert.deepEqual(['foot:1R', 'foot:2R', 'foot:2L'].map((id) => of(id).joints[0].rest), [-20, -40, -40]);
  assert.deepEqual(of('foot:2R').variants, ['front', 'bent'].reverse());
  const x = (id) => put(of(id).matrix, [1, 0, 0]).map((v, i) => v - of(id).matrix[i * 4 + 3]);
  assert.ok(x('leg:2R')[2] > 0.4 && x('leg:2L')[2] > 0.4 && Math.abs(x('leg:1R')[2]) < 1e-9, 'both to the front');
});

test('kinds of pieces go by name: binding, or only suggested', () => {
  const { rig } = read('model m\n  kind tail 24482|3957a\n  K: claw|*\n  A: antenna\n  T: tail\n  E: 98138\npart b\n  =\n    KATE\n');
  assert.deepEqual(rig.parts[0].pieces.map((p) => [p.kind, p.name.join()]), [['claw', '15070,49668,*'], ['antenna', '4592c01,3957a,3957b'], ['tail', '24482,3957a'], ['eye', '98138']]);
  assert.throws(() => read('model m\n  kind tail\npart b\n  =\n    #\n'), /of which pieces/);
});

test('a piece leans about its middle; a part there once is moved by its name', () => {
  const { rig } = read('model m\npart b\n  A: 54200 lean front 45\n  =\n    A1\npart head on b 1\n  =\n    ###\n    #@4\npart mast on head 4 right mirror\n  swing -30..30\n  =\n    @#\nmove nod\n  0 mast swing 20\n  1 rest\n');
  const row = toLdraw(rig).split(/\r?\n/).find((l) => l.endsWith('54200.dat')).split(' ').map(Number);
  assert.deepEqual(row.slice(5, 14).map((v) => Math.round(v * 1000) / 1000), [1, 0, 0, 0, 0.707, -0.707, 0, 0.707, 0.707]);
  assert.throws(() => read('model m\npart b\n  A: 3005 lean up 45\n  =\n    A\n'), /cannot lean/);
});

test('it tells of legs that cross, of a belly on the ground, of claws with nothing behind', () => {
  const told = (text) => read(text).warnings.map((w) => w.rule);
  assert.deepEqual(told('model m\npart b\n  =\n    1###\npart leg on b 1 mirror\n  role leg\n  =\n    @#\n').sort(), ['crossed', 'stand']);
  const claw = (way) => told(`model m\npart b\n  K: claw points ${way}\n  =\n    .#K\n    ##.\n    .#K\n`);
  assert.deepEqual([claw('front'), claw('right')], [['base'], []]);
});

test('it tells of an eye that sees nothing', () => {
  const told = (rows) => read(`model m\npart b\n  E: eye\n  =\n${rows.map((r) => `    ${r}\n`).join('')}`).warnings.map((w) => w.rule);
  assert.deepEqual([told(['#', 'E']), told(['E', '#']), told(['EE'])], [[], ['blind'], []]);
});

const cellsAt = (rig, part) => rig.parts.filter((p) => p.part === part).flatMap((p) => p.cells.map((c) => put(p.matrix, c.at).map((v) => Math.round(v * 10) / 10 + 0)));

test('what repeats is the same as written out: layers, groups of layers, rows, motifs', () => {
  const same = (short, long) => assert.deepEqual(cellsAt(read(model(`part a\n${short}`)).rig, 'a'), cellsAt(read(model(`part a\n${long}`)).rig, 'a'));
  same('  = x3\n  ##', '  =\n  ##\n  =\n  ##\n  =\n  ##');
  same('  =\n  ##\n  -\n  #.\n  repeat 2 x2', '  =\n  ##\n  -\n  #.\n  =\n  ##\n  -\n  #.');
  same('  =\n  ### x2\n  #..', '  =\n  ###\n  ###\n  #..');
  same('  =\n  (##.*3)#', '  =\n  ##.##.##.#');
});

test('a mark that repeats, or is aimed several ways, holds a part each time', () => {
  const { rig } = read(model('part trunk\n  1: aim 0|180 step 90\n  =\n  #\n  =\n  1\n  repeat 2 x2\npart bough on trunk 1\n  =\n  @#\n'));
  assert.deepEqual(rig.parts.slice(1).map((p) => [p.id, p.aim]), [['bough:.1', 0], ['bough:.2', 180], ['bough:.3', 90], ['bough:.4', 270]]);
  assert.deepEqual(cellsAt(rig, 'bough'), [[1, 1.8, 0], [-1, 1.8, 0], [0, 4.2, 1], [0, 4.2, -1]]);
});

test('end to end: each on the one before, and what hangs on it on the last', () => {
  const { rig, errors } = read(model(`${ROOT}part tail on body 1 mirror x3\n  lift 0..30\n  =\n  @1\npart tip on tail 1\n  =\n  @#\nmove curl\n  0 tail lift 30\n  1 tail:Rx2 lift 0\n`.replace('1 mirror x3', '1 x3 mirror')));
  assert.deepEqual(errors, []);
  assert.deepEqual(rig.parts.map((p) => [p.id, p.parent]).slice(1), [['tail:Rx1', 'body'], ['tail:Lx1', 'body'], ['tail:Rx2', 'tail:Rx1'], ['tail:Lx2', 'tail:Lx1'], ['tail:Rx3', 'tail:Rx2'], ['tail:Lx3', 'tail:Lx2'], ['tip:Rx3', 'tail:Rx3'], ['tip:Lx3', 'tail:Lx3']]);
  assert.deepEqual(cellsAt(rig, 'tip').map((p) => p[0]), [5.5, -5.5]);
});

test('what cannot be repeated says so', () => {
  assert.throws(() => read(model('part a\n  = x0\n  #')), /1 to 200/);
  assert.throws(() => read(model('part a\n  =\n  #\n  repeat 2 x2')), /not 2 layers/);
  assert.throws(() => read(model('part a\n  =\n  (##.*3#')), /no row of cells/);
  assert.throws(() => read(model(`${ROOT}part b on body 1 x2\n  =\n  @#`)), /b has no mark 1/);
});

const TREE = 'part trunk\n  1: aim 0|180 step 90 size 1..0\n  =\n  #\n  =\n  1\n  repeat 2 x1..5\npart bough on trunk 1\n  color red|green|blue\n  lift -20..20\n  vary size 0.2, aim 10, lift 9, color\n  =\n  @#(#*0..4)\n';

test('a count that goes from one to another is told by the size', () => {
  const tree = (size) => read(model(TREE), { size }).rig;
  assert.deepEqual([1, 0.5, 0.01].map((s) => tree(s).parts.length), [11, 7, 3]);
  assert.deepEqual(tree(1).parts.slice(1).map((p) => p.cells.length), [5, 5, 4, 4, 3, 3, 2, 2, 1, 1]);
  const { rig } = read(model(`${ROOT}part tail on body 1 x1..4\n  size 1..0.25\n  =\n  @1(#*0..4)\n`));
  assert.deepEqual(rig.parts.slice(1).map((p) => [p.id, p.cells.length]), [['tail:x1', 5], ['tail:x2', 4], ['tail:x3', 3], ['tail:x4', 2]]);
});

test('nothing left of a part: neither it nor what is on it', () => {
  const text = model(`${ROOT}part arm on body 1\n  =\n  @(1*0..1)\npart hand on arm 1\n  =\n  @#\nmove go\n  0 hand lift 10\n`.replace('part hand on arm 1\n', 'part hand on arm 1\n  lift 0..10\n'));
  assert.deepEqual([1, 0.2].map((size) => read(text, { size }).rig.parts.length), [3, 1]);
});

test('chance: as drawn without a seed, always the same with one, no two alike', () => {
  const tree = (o) => read(model(TREE), o).rig.parts;
  const told = (parts) => parts.slice(1).map((p) => [p.aim, p.joints[0].rest, p.cells[0].color, p.cells.length]);
  assert.deepEqual(tree({})[1].cells[0].color, ['red', 'green', 'blue']);
  assert.deepEqual(told(tree({ seed: 7 })), told(tree({ seed: 7 })));
  assert.notDeepEqual(told(tree({ seed: 7 })), told(tree({ seed: 8 })));
  for (const [aim, lift, color] of told(tree({ seed: 7 }))) {
    assert.ok(Math.min(...[0, 90, 180, 270, 360, 450, 540].map((a) => Math.abs(aim - a))) <= 10 && Math.abs(lift) <= 9 && color.length === 1);
  }
  const there = Array.from({ length: 200 }, (_, seed) => read(model(`${ROOT}part arm on body 1\n  chance 0.7\n  =\n  @#\n`), { seed }).rig.parts.length - 1);
  assert.ok(Math.abs(there.reduce((a, b) => a + b) / 200 - 0.7) < 0.1);
});

test('grown, it is the same one', () => {
  for (const name of ['fir', 'palm', 'tree']) {
    const [young, old] = [0.5, 0.9].map((size) => read(example(`${name}.brickrig`), { size, seed: 3 }).rig.parts);
    const [leaf] = name === 'fir' ? ['bough'] : name === 'palm' ? ['leaf'] : ['bough'];
    const told = (parts) => parts.filter((p) => p.part === leaf).map((p) => `${p.aim.toFixed(2)} ${p.joints[0].rest.toFixed(2)} ${p.cells.at(-1)?.color}`);
    assert.ok(told(young).length && told(young).every((t) => told(old).includes(t)), name);
  }
});

test('one color for all of a model', () => {
  const colors = (seed) => new Set(read(example('flower.brickrig'), { seed }).rig.parts.filter((p) => p.part === 'petal').map((p) => p.cells[0].color.join()));
  const all = [1, 2, 3, 4, 5, 6, 7, 8].map(colors);
  assert.ok(all.every((c) => c.size === 1) && new Set(all.map((c) => [...c][0])).size > 1);
});

test('sizes and chances that cannot be', () => {
  for (const [bad, why] of [['  = x3..2\n  #', /1 to 200/], ['  vary shift 2\n  =\n  #', /what varies/], ['  vary size\n  =\n  #', /what varies/], ['  chance 2\n  =\n  #', /between 0 and 1/], ['  size -1\n  =\n  #', /0 or more/]]) assert.throws(() => read(model(`part a\n${bad}`)), why);
});
