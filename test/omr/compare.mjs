#!/usr/bin/env node
// Piece by piece, how far an LDraw model is from another: compare.mjs ours theirs
import { readFileSync } from 'node:fs';

const flat = (text) => {
  // Its files, the first with the others in it.
  const files = {};
  let name = '';
  for (const l of text.split(/\r?\n/)) {
    if (/^0 FILE /.test(l)) name = l.slice(7).trim().toLowerCase();
    (files[name] ??= []).push(l.trim());
  }
  const out = [];
  const walk = (file, p, m) => {
    for (const l of files[file]) {
      if (l[0] !== '1') continue;
      const w = l.split(/\s+/);
      const v = w.slice(2, 14).map(Number);
      const row = (r, x, y, z) => m[r * 3] * x + m[r * 3 + 1] * y + m[r * 3 + 2] * z;
      const at = [0, 1, 2].map((r) => row(r, v[0], v[1], v[2]) + p[r]);
      const turn = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => row(r, v[3 + c], v[6 + c], v[9 + c])));
      const it = w.slice(14).join(' ').toLowerCase();
      if (files[it]) walk(it, at, turn);
      else out.push({ color: w[1], at, turn, name: it.replace('.dat', '') });
    }
  };
  walk(Object.keys(files).find((f) => files[f].some((l) => l[0] === '1')), [0, 0, 0], [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  return out;
};
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

// Plates and the like, that look the same turned by half.
const EVEN = new Set(['3031', '3022', '3020', '3023', '3710', '3024', '3021', '3623', '2412a', '6141', '3069b', '3300', '30386']);
const half = (t) => [-t[0], t[1], -t[2], -t[3], t[4], -t[5], -t[6], t[7], -t[8]];

export function compare(ours, theirs) {
  const [a, b] = [flat(ours), flat(theirs)];
  const anchor = b.find((p) => a.filter((o) => o.name === p.name).length === 1 && b.filter((o) => o.name === p.name).length === 1);
  const mine = a.find((o) => o.name === anchor.name);
  const by = anchor.at.map((v, i) => v - mine.at[i]);
  const left = a.map((o) => ({ ...o, at: o.at.map((v, i) => v + by[i]) }));
  const out = { pieces: b.length, missing: [], extra: [], off: 0, turned: 0, color: 0 };
  for (const p of b) {
    const near = left.filter((o) => o.name === p.name).sort((x, y) => far(x.at, p.at) - far(y.at, p.at))[0];
    if (!near || far(near.at, p.at) > 20) { out.missing.push(p.name); continue; }
    left.splice(left.indexOf(near), 1);
    out.off = Math.max(out.off, far(near.at, p.at));
    out.turned = Math.max(out.turned, Math.min(far(near.turn, p.turn), EVEN.has(p.name) ? far(half(near.turn), p.turn) : 9));
    if (near.color !== p.color) out.color++;
    if (process.env.ALL) console.log(p.name, near.at.map((v, i) => +(v - p.at[i]).toFixed(2)), +far(near.turn, p.turn).toFixed(2), near.color, p.color);
  }
  out.extra = left.map((o) => o.name);
  return out;
}

if (process.argv[1]?.endsWith('compare.mjs')) {
  const [ours, theirs] = process.argv.slice(2).map((f) => readFileSync(f, 'utf8'));
  console.log(compare(ours, theirs));
}
