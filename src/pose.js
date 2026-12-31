// A model at a moment of one of its moves, for a picture: joints go straight from a key to
// the next.

import { about, invert, times } from './matrix.js';
import { BrickrigError } from './parse.js';

export function poseOf(rig, name, at = 0) {
  const move = rig.moves.find((m) => m.name === name);
  if (!move) throw new BrickrigError(`there is no move ${name}`);
  // Of a joint, the keys that set it: when, to what.
  const angle = (copy, suffix, joint) => {
    const keys = [];
    for (const k of move.keys) {
      if (k.rest) keys.push([k.at, joint.rest]);
      for (const s of k.set) if (s.part === copy.part && s.joint === joint.kind && (s.copy ?? suffix) === suffix) keys.push([k.at, s.to]);
    }
    const next = keys.findIndex(([t]) => t >= at);
    const [a, b] = [next < 0 ? keys.at(-1) : next ? keys[next - 1] : [0, joint.rest], keys[next]];
    if (!b || !a) return a ? a[1] : joint.rest;
    return b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0]) : b[1];
  };
  const placed = new Map();
  const parts = rig.parts.map((copy) => {
    const up = copy.parent && placed.get(copy.parent);
    const frame = up ? times(up.matrix, times(invert(up.was), copy.frame)) : copy.frame;
    const matrix = ['swing', 'lift', 'twist'].reduce((m, kind) => {
      const j = copy.joints.find((o) => o.kind === kind);
      return j ? times(m, about(j.axis, angle(copy, copy.id.split(':')[1] ?? '', j))) : m;
    }, frame);
    placed.set(copy.id, { matrix, was: copy.matrix });
    return { ...copy, frame, matrix };
  });
  return { ...rig, parts };
}
