// Free cells, covered with the pieces they may be: the biggest first, laid across from one
// layer to the next.

import { fillers } from './pieces.js';

const near = (v) => Math.round(v * 2) / 2;

export function fill(cells) {
  const groups = new Map();
  for (const c of cells) {
    const key = JSON.stringify([c.at[1].toFixed(3), c.size[1], c.only, c.color]);
    groups.set(key, [...(groups.get(key) || []), c]);
  }
  const heights = [...new Set(cells.map((c) => c.at[1].toFixed(3)))].sort((a, b) => a - b);
  const pieces = [];
  let missed = 0;
  for (const list of groups.values()) {
    const first = list[0];
    const along = heights.indexOf(first.at[1].toFixed(3)) % 2 === 0;
    const left = new Map(list.map((c) => [`${near(c.at[0])} ${near(c.at[2])}`, c]));
    const [asked, others] = fillers(Math.round(first.size[1] / 0.4), first.only);
    const lay = (kinds) => {
      for (const [name, [long, wide]] of kinds) {
        for (const lengthways of long === wide ? [true] : [along, !along]) {
          const [w, d] = lengthways ? [long, wide] : [wide, long];
          for (const c of [...left.values()].sort((a, b) => a.at[2] - b.at[2] || a.at[0] - b.at[0])) {
            const under = [];
            for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) under.push(`${near(c.at[0]) + i} ${near(c.at[2]) + k}`);
            if (!under.every((u) => left.has(u))) continue;
            under.forEach((u) => left.delete(u));
            pieces.push({ name: [name], points: [lengthways ? 'front' : 'right'], studs: ['up'], turn: [0], shift: [0, 0, 0], color: first.color, at: [c.at[0] + (w - 1) / 2, c.at[1], c.at[2] + (d - 1) / 2], size: [w, first.size[1], d] });
          }
        }
      }
    };
    lay(asked);
    lay(others);
    missed += left.size;
    if (left.size) lay(fillers(Math.round(first.size[1] / 0.4), ['*'])[1]); // better than a hole
  }
  return { pieces, missed };
}
