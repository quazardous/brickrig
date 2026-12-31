// The layers of a part as many times as told. A count may go from one to another: which one
// is by the size of the copy, 0 to 1.

const most = (a) => Math.min(1, Math.max(0, a));
export const countAt = ({ min, max }, size) => Math.round(min + (max - min) * most(size));
// Of a series that goes from a size to another, that of one of them.
export const along = ([a, b], n, count) => (count > 1 ? a + ((b - a) * n) / (count - 1) : a);

// One row, its motifs written out. tags: of each cell, which repetition it is of.
function rowAt(bits, size) {
  let row = '';
  const tags = [];
  bits.forEach(({ motif, count }, n) => {
    for (let k = 0, all = count ? countAt(count, size) : 1; k < all; k++) {
      row += motif;
      tags.push(...[...motif].map(() => (count ? `${n}.${k} ` : '')));
    }
  });
  return { row, tags };
}

// drawing: layers, and groups of them ({ list, count }), as parsed.
export function layersAt(drawing, size) {
  return drawing.flatMap((one) => {
    if (one.list) {
      const list = layersAt(one.list, size);
      if (!one.count) return list;
      return Array.from({ length: countAt(one.count, size) }, (_, k) => list.map((l) => ({ ...l, tags: l.tags.map((r) => r.map((t) => `${k} ${t}`)) }))).flat();
    }
    const layer = { high: one.high, line: one.line, rows: [], tags: [] };
    for (const { bits, deep } of one.rows) {
      const { row, tags } = rowAt(bits, size);
      for (let k = 0, all = deep ? countAt(deep, size) : 1; k < all; k++) {
        layer.rows.push(row);
        layer.tags.push(deep ? tags.map((t) => `r${k} ${t}`) : tags);
      }
    }
    return [layer];
  });
}
