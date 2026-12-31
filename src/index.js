import { over, parse } from './parse.js';
import { DEFAULT, gather, PROFILES } from './profiles.js';
import { resolve } from './resolve.js';
import { check } from './check.js';

export { parse, parseProfile, BrickrigError, VERSION } from './parse.js';
export { resolve, PLATE } from './resolve.js';
export { check } from './check.js';
export { toLdraw } from './ldraw.js';
export { poseOf } from './pose.js';
export { facesOf, toSvg } from './svg.js';
export { fill } from './fill.js';

export { PROFILES } from './profiles.js';

// A text, read, placed and looked over. Throws a BrickrigError where it cannot be read;
// errors: it can, but goes against a rule; warnings: it may.
// profiles: texts of more of them, by name; use: these, in place of those the model names. size, seed: see resolve.
export function read(text, { profiles = {}, use = null, size = 1, seed = null } = {}) {
  const model = parse(text);
  const names = use ?? (model.profiles.length ? model.profiles : [DEFAULT]);
  const { rules, missing } = gather(names, { ...PROFILES, ...profiles });
  const rig = resolve(model, { size, seed });
  const none = missing.map((name) => ({ rule: null, level: 'warn', part: model.name, message: `there is no profile ${name} here`, line: 1 }));
  const told = [...none, ...check(rig, model, over(rules, model.rules))];
  const [errors, warnings] = ['error', 'warn'].map((level) => told.filter((t) => t.level === level));
  return { model, rig, errors, warnings };
}
