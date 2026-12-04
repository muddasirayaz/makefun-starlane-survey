// A tiny seeded random source (mulberry32) so ?seed=N always builds
// the same starfield and the same survey, in play and in screenshots.

export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function range(low, high) {
    return low + next() * (high - low);
  }
  function pick(list) {
    return list[Math.floor(next() * list.length) % list.length];
  }
  return { next, range, pick };
}
