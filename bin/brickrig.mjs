#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BrickrigError, parseProfile, PROFILES, poseOf, read, toLdraw, toSvg } from '../src/index.js';
import { fill } from '../src/fill.js';
import { worth } from '../src/resolve.js';

const OUT = { check: null, json: (rig) => `${JSON.stringify(rig, null, 1)}\n`, ldraw: toLdraw, svg: toSvg };
const { values: said, positionals } = parseArgs({ allowPositionals: true, options: { level: { type: 'string' }, profile: { type: 'string' } } });
const [what, file, move, at] = positionals;
if (!(what in OUT) || !file) {
  console.error('brickrig check|json|ldraw|svg <file.brickrig> [move [moment, 0 to 1]] [--level 0..4] [--profile game|set|<file>]');
  process.exit(2);
}
// A profile: one we have, or a file, that goes by the name it gives itself.
function wants() {
  const level = said.level === undefined ? null : Number(said.level);
  if (level !== null && !(level in [0, 1, 2, 3, 4])) throw new BrickrigError('a level is 0 to 4');
  if (!said.profile || PROFILES[said.profile]) return { level, profile: said.profile };
  const text = readFileSync(said.profile, 'utf8');
  const { name } = parseProfile(text);
  return { level, profile: name, profiles: { [name]: text } };
}

try {
  const { rig, warnings } = read(readFileSync(file, 'utf8'), wants());
  for (const w of warnings) console.error(`${file}:${w.line}: ${w.level}: ${w.part}: ${w.message} [${w.check}]`);
  if (OUT[what]) process.stdout.write(OUT[what](move ? poseOf(rig, move, Number(at ?? 0)) : rig));
  else {
    const all = rig.parts.flatMap((p) => [...fill(p.cells).pieces, ...p.pieces]);
    console.log(`${rig.name}: ${rig.parts.length} parts, ${all.length} pieces worth ${worth(rig)} 1x1 bricks, ${warnings.length} warnings`);
    process.exit(warnings.some((w) => w.level === 'error') ? 1 : 0);
  }
} catch (e) {
  if (e.name !== 'Error' && e.constructor.name !== 'BrickrigError') throw e;
  console.error(`${file}: ${e.message}`);
  process.exit(1);
}
