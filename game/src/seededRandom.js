// Deterministic seeded random numbers, so track decoration, AI jitter and every
// staged screenshot are identical on every run with the same seed.

export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    pick(items) {
      return items[Math.floor(this.next() * items.length) % items.length];
    },
  };
}

export function hashStringToSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
