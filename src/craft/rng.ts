/** Deterministic, seedable RNG (mulberry32) so simulations are reproducible. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Weighted pick by `.weight`. Returns null if the list is empty or total weight is 0. */
export function weightedPick<T extends { weight: number }>(items: T[], rng: () => number): T | null {
  let total = 0;
  for (const it of items) total += it.weight;
  if (total <= 0) return null;
  let r = rng() * total;
  for (const it of items) {
    r -= it.weight;
    if (r < 0) return it;
  }
  return items[items.length - 1] ?? null;
}

/** Uniform pick. Returns null if empty. */
export function uniformPick<T>(items: T[], rng: () => number): T | null {
  if (items.length === 0) return null;
  return items[Math.floor(rng() * items.length)];
}

/** Weighted sample of up to n DISTINCT items (without replacement). Used for desecration's choose-of-3. */
export function weightedSample<T extends { weight: number }>(
  items: T[],
  n: number,
  rng: () => number,
): T[] {
  const pool = items.slice();
  const out: T[] = [];
  while (out.length < n && pool.length > 0) {
    const pick = weightedPick(pool, rng);
    if (!pick) break;
    out.push(pick);
    pool.splice(pool.indexOf(pick), 1);
  }
  return out;
}
