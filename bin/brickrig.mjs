#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { parseProfile, PROFILES, poseOf, read, toLdraw, toSvg } from '../src/index.js';
import { VIEWS } from '../src/svg.js';
import { fill } from '../src/fill.js';
import { worth } from '../src/resolve.js';

const OUT = { check: null, count: countOf, json: (rig) => `${JSON.stringify(rig, null, 1)}\n`, ldraw: toLdraw, svg: (rig) => toSvg(rig, 640, said.from) };
const { values: said, positionals } = parseArgs({ allowPositionals: true, options: { profile: { type: 'string' }, from: { type: 'string', default: 'corner' }, size: { type: 'string', default: '1' }, seed: { type: 'string' } } });
const [what, file, move, at] = positionals;
if (!(what in OUT) || !file || !VIEWS[said.from] || !(Number(said.size) > 0)) {
  console.error(`brickrig check|count|json|ldraw|svg <file.brickrig> [move [moment, 0 to 1]] [--profile creative,tidy,solid,real,game,<file>] [--from ${Object.keys(VIEWS).join('|')}] [--size 0..1] [--seed N]`);
  process.exit(2);
}
// What each part is worth, and all of its copies: where a budget goes.
function countOf(rig) {
  const rows = [...new Set(rig.parts.map((p) => p.part))].map((name) => {
    const copies = rig.parts.filter((p) => p.part === name);
    return [name, worth({ parts: [copies[0]] }), copies.length, worth({ parts: copies })];
  });
  const line = ([name, one, n, all]) => `${String(name).padEnd(16)}${String(one).padStart(6)}  x ${String(n).padEnd(3)}${String(all).padStart(6)}`;
  return `${[...rows.map(line), `${'all'.padEnd(16)}${String(worth(rig)).padStart(17)}`].join('\n')}\n`;
}
// Profiles, by commas: those we have, or files, that go by the names they give themselves.
function wants() {
  const own = { size: Number(said.size), seed: said.seed ?? null };
  if (!said.profile) return own;
  const profiles = {};
  const use = said.profile.split(',').map((one) => {
    if (PROFILES[one]) return one;
    const text = readFileSync(one, 'utf8');
    const { name } = parseProfile(text);
    profiles[name] = text;
    return name;
  });
  return { ...own, use, profiles };
}

try {
  const { rig, errors, warnings } = read(readFileSync(file, 'utf8'), wants());
  for (const w of [...errors, ...warnings]) console.error(`${file}:${w.line}: ${w.level}: ${w.part}: ${w.message}${w.rule ? ` [${w.rule}]` : ''}`);
  if (OUT[what]) process.stdout.write(OUT[what](move ? poseOf(rig, move, Number(at ?? 0)) : rig));
  else {
    const all = rig.parts.flatMap((p) => [...fill(p.cells).pieces, ...p.pieces]);
    console.log(`${rig.name}: ${rig.parts.length} parts, ${all.length} pieces worth ${worth(rig)} 1x1 bricks, ${errors.length} errors, ${warnings.length} warnings`);
    process.exit(errors.length ? 1 : 0);
  }
} catch (e) {
  if (e.name !== 'Error' && e.constructor.name !== 'BrickrigError') throw e;
  console.error(`${file}: ${e.message}`);
  process.exit(1);
}
