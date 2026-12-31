// Rules that go together. A program that builds models adds its own.

import { over, parseProfile } from './parse.js';

export const DEFAULT = 'creative';
export const PROFILES = {
  creative: 'profile creative\n  rule unused-variant, unfilled, crossed, stand, base, blind',
  tidy: 'profile tidy\n  rule unused-mark, through, overlap, feet',
  solid: 'profile solid\n  rule apart error, no-left error',
  real: 'profile real\n  with creative tidy solid\n  rule through error, overlap error, hold error',
  game: `profile game
  rule roles body head arm leg foot jaw tail wing antenna weapon
  rule gaits biped trot tripod wave crawl hover
  rule events hit step`,
};

// The rules of all these together, and the names of those there are not. all: texts, by name.
export function gather(names, all) {
  const [seen, missing] = [new Set(), []];
  const add = (rules, name) => {
    if (seen.has(name)) return rules;
    seen.add(name);
    if (!all[name]) {
      missing.push(name);
      return rules;
    }
    const p = parseProfile(all[name]);
    return over(p.with.reduce(add, rules), p.rules);
  };
  return { rules: names.reduce(add, {}), missing };
}
