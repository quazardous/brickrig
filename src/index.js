import { parse } from './parse.js';
import { resolve } from './resolve.js';
import { check } from './check.js';

export { parse, BrickrigError, VERSION } from './parse.js';
export { resolve, PLATE } from './resolve.js';
export { check } from './check.js';
export { toLdraw } from './ldraw.js';
export { poseOf } from './pose.js';
export { toSvg } from './svg.js';

// A text, read, placed and looked over. Throws a BrickrigError where it cannot be read.
export function read(text) {
  const model = parse(text);
  const rig = resolve(model);
  return { model, rig, warnings: check(rig, model) };
}
