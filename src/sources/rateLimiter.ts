/**
 * Header-aware client-side rate limiter for the official trade API.
 *
 * GGG returns rules as `X-Rate-Limit-Account` / `X-Rate-Limit-Ip` headers in the form
 * "max:period:timeout" (comma-separated tiers). Exceeding a rule triggers a long timeout, so we
 * self-throttle to stay strictly under every active rule, and hard-block on a 429 (Retry-After).
 * Conservative by design — this is ban-safety, not a hot path.
 */

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface Rule {
  max: number;
  period: number; // seconds
}

export class RateLimiter {
  private hits: number[] = [];
  // Conservative defaults until the real policy headers are seen.
  private rules: Rule[] = [{ max: 3, period: 5 }];
  private blockedUntil = 0;

  /** Wait until issuing one request would not violate any known rule. */
  async acquire(): Promise<void> {
    for (;;) {
      const now = Date.now();
      if (now < this.blockedUntil) {
        await sleep(this.blockedUntil - now);
        continue;
      }
      const maxWindowMs = Math.max(...this.rules.map((r) => r.period)) * 1000;
      this.hits = this.hits.filter((t) => now - t < maxWindowMs);

      let wait = 0;
      for (const r of this.rules) {
        const windowMs = r.period * 1000;
        const inWindow = this.hits.filter((t) => now - t < windowMs);
        if (inWindow.length >= r.max) {
          const oldest = Math.min(...inWindow);
          wait = Math.max(wait, windowMs - (now - oldest) + 300); // +margin
        }
      }
      if (wait > 0) {
        await sleep(wait);
        continue;
      }
      this.hits.push(Date.now());
      return;
    }
  }

  /** Update rules from a response's rate-limit headers (account + ip tiers all apply). */
  update(headers: Headers): void {
    const rules: Rule[] = [];
    for (const key of ["x-rate-limit-account", "x-rate-limit-ip", "x-rate-limit-client"]) {
      const v = headers.get(key);
      if (!v) continue;
      for (const part of v.split(",")) {
        const [max, period] = part.split(":").map(Number);
        if (max && period) rules.push({ max, period });
      }
    }
    if (rules.length) this.rules = rules;
  }

  /** Hard block for `seconds` (used on HTTP 429 Retry-After). */
  block(seconds: number): void {
    this.blockedUntil = Date.now() + seconds * 1000;
  }

  describe(): string {
    return this.rules.map((r) => `${r.max}/${r.period}s`).join(", ");
  }
}
