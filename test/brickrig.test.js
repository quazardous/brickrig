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
    const { rig, warnings } = read(example(name));
    assert.deepEqual(warnings, []);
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

const slips = {
  'a limb through its body': [`  level 2\npart body\n  =\n  1##\npart arm on body 1 mirror\n  =\n  @##\n`, /goes through body/],
  'a variant for nothing': [`variant wide\n  leg aim 30\n${ROOT}part arm on body 1:wide\n  =\n  @#\n`, /for nothing/],
  'a mark for nothing': [`  level 2\n${ROOT}`, /nothing is on its mark 1/],
  'cells that cannot be what they must': ['part body\n  #: 3001\n  =\n  ###\n', /3 of its free cells/],
};
for (const [name, [text, message]] of Object.entries(slips)) test(`warned of: ${name}`, () => assert.ok(read(model(text)).warnings.some((w) => message.test(w.message))));

const warned = {
  'cells apart': ['part body\n  =\n  #.#\n', /touch none/],
  'a hinge that turns two ways': [`${ROOT}part arm on body 1 by hinge\n  lift 0..20 swing 0..20\n  =\n  @#\n`, /held by hinge/],
  'one part in another': [`${ROOT}part arm on body 1\n  =\n  @##\n  ###\n`, /goes into/],
  'nothing on the left': ['part body\n  =\n  .#1\n  ##.\npart arm on body 1 mirror\n  =\n  @#\n', /to hold its left copy/],
};
for (const [name, [text, message]] of Object.entries(warned)) {
  test(`only from its level on, warned of: ${name}`, () => {
    const told = (level) => read(model(`  level ${level}\n${text}`)).warnings.some((w) => message.test(w.message));
    assert.deepEqual([told(1), told(4)], [false, true]);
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
test('checks: a level for the model, or for one part; told by name', () => {
  const told = (head, own = '') => read(model(`  level 2\n  check overlap off\n${head}${ROOT}part arm on body 1${own}\n  =\n  ##@1\n`)).warnings.map((w) => `${w.level} ${w.check} ${w.part}`);
  assert.deepEqual(told(''), ['warn unused-mark arm']);
  assert.deepEqual(told('  check unused-mark error, overlap warn\n'), ['error unused-mark arm', 'warn overlap arm']);
  assert.deepEqual(told('', '\n  check unused-mark off'), []);
  assert.throws(() => told('  check nonsense off\n'), /no check/);
  assert.throws(() => told('  check apart loud\n'), /off, warn, error/);
});

test('profiles: level, gap, words; the model goes before, and what is asked for before all', () => {
  const wide = 'profile wide\n  level 2\n  gap 0.2\n  bricks 5\n  check unused-mark off\n  knows role wing\n';
  const text = `${ROOT}part arm on body 1\n  role arm\n  lift 0..20\n  =\n  @#1\n`;
  const { model: m, warnings } = read(model(`  profile wide\n${text}`), { profiles: { wide } });
  assert.deepEqual([m.level, m.gap, warnings.map((w) => w.check)], [2, 0.2, ['word', 'bricks']]);
  const over = read(model(`  profile wide\n  gap 0\n  bricks 9..10\n  check word off\n${text}`), { profiles: { wide }, level: 0 });
  assert.deepEqual([over.model.level, over.model.gap, over.warnings], [0, 0, []]);
  assert.deepEqual(read(model(`  profile nobody\n${ROOT}`)).warnings.map((w) => w.check), ['profile']);
  assert.throws(() => read(model(`  level 7\n${text}`)), /0 to 4/);
});

test('left, right: that copy only, and what hangs on it', () => {
  const ids = (text) => read(model(text)).rig.parts.map((p) => p.id);
  assert.deepEqual(ids(`${ARM}part big on arm 1 right\n  =\n  @##\npart small on arm 1 left\n  =\n  @#1\npart nail on small 1\n  =\n  @#\n`), ['body', 'arm:R', 'arm:L', 'big:R', 'small:L', 'nail:L']);
  assert.throws(() => read(model(`${ROOT}part arm on body 1 left\n  =\n  @#\n`)), /on that side/);
});

test('bricks: what it is to be worth', () => {
  const told = (n) => read(model(`  bricks ${n}\n${ROOT}part arm on body 1\n  =\n  @##\n`)).warnings.map((w) => w.message);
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
