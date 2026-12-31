#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { read, toLdraw, toSvg } from '../src/index.js';

const OUT = { check: null, json: (rig) => `${JSON.stringify(rig, null, 1)}\n`, ldraw: toLdraw, svg: toSvg };
const [what, file] = process.argv.slice(2);
if (!(what in OUT) || !file) {
  console.error('brickrig check|json|ldraw|svg <file.brickrig>');
  process.exit(2);
}
try {
  const { rig, warnings } = read(readFileSync(file, 'utf8'));
  for (const w of warnings) console.error(`${file}:${w.line}: ${w.part}: ${w.message}`);
  if (OUT[what]) process.stdout.write(OUT[what](rig));
  else {
    const n = rig.parts.reduce((s, p) => s + p.cells.length + p.pieces.length, 0);
    console.log(`${rig.name}: ${rig.parts.length} parts, ${n} cells and pieces, ${warnings.length} warnings`);
    process.exit(warnings.length ? 1 : 0);
  }
} catch (e) {
  if (e.name !== 'Error' && e.constructor.name !== 'BrickrigError') throw e;
  console.error(`${file}: ${e.message}`);
  process.exit(1);
}
