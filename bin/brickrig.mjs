#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { poseOf, read, toLdraw, toSvg } from '../src/index.js';
import { fill } from '../src/fill.js';
import { worth } from '../src/resolve.js';

const OUT = { check: null, json: (rig) => `${JSON.stringify(rig, null, 1)}\n`, ldraw: toLdraw, svg: toSvg };
const [what, file, move, at] = process.argv.slice(2);
if (!(what in OUT) || !file) {
  console.error('brickrig check|json|ldraw|svg <file.brickrig> [move [moment, 0 to 1]]');
  process.exit(2);
}
try {
  const { rig, warnings } = read(readFileSync(file, 'utf8'));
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
