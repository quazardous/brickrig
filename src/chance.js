// Chance that is always the same for the same words: a seed, a copy, what it is for. 0 to 1.
export function luck(...said) {
  let h = 2166136261;
  for (const c of said.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// So much more or less.
export const around = (by, ...said) => (luck(...said) * 2 - 1) * by;
