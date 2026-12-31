import { parse, parseProfile } from './parse.js';
import { PROFILES } from './profiles.js';
import { resolve } from './resolve.js';
import { check } from './check.js';

export { parse, parseProfile, BrickrigError, VERSION } from './parse.js';
export { resolve, PLATE } from './resolve.js';
export { check } from './check.js';
export { toLdraw } from './ldraw.js';
export { poseOf } from './pose.js';
export { toSvg } from './svg.js';

export { PROFILES } from './profiles.js';

// A text, read, placed and looked over. Throws a BrickrigError where it cannot be read.
// profiles: their texts, by name, more than those above; profile, level: over what the model says.
export function read(text, { profiles = {}, profile = null, level = null } = {}) {
  const model = parse(text);
  model.profile = profile ?? model.profile;
  const own = { ...PROFILES, ...profiles }[model.profile];
  const wants = own ? parseProfile(own) : null;
  model.level = level ?? model.level ?? wants?.level ?? 1;
  model.gap ??= wants?.gap ?? 0;
  model.bricks ??= wants?.bricks ?? null;
  const rig = resolve(model);
  return { model, rig, warnings: check(rig, model, wants) };
}
