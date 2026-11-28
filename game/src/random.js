// The one source of randomness: a seeded mulberry32 PRNG. The game never calls
// Math.random or Date.now, so a seed plus the same inputs always replays identically.

/** Create a deterministic PRNG from a 32-bit seed. */
export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic integer in [0, n) from a PRNG created by createRandom. */
export function randInt(next, n) {
  return Math.floor(next() * n);
}
