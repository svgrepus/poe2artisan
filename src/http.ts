import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { ROOT, USER_AGENT } from "./config.js";

const CACHE_DIR = join(ROOT, "data", "cache");

interface CacheEntry<T> {
  fetchedAt: number;
  ttlMs: number;
  data: T;
}

function cachePath(key: string): string {
  const hash = createHash("sha1").update(key).digest("hex").slice(0, 16);
  return join(CACHE_DIR, `${hash}.json`);
}

/**
 * GET JSON with a descriptive User-Agent and an on-disk TTL cache.
 * Used for the open trade2 static-data endpoints (leagues / stats / items),
 * which are large and change at most once per patch — perfect for caching.
 */
export async function getJsonCached<T>(
  url: string,
  ttlMs = 24 * 60 * 60 * 1000,
): Promise<T> {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = cachePath(url);

  if (existsSync(file)) {
    const entry = JSON.parse(readFileSync(file, "utf8")) as CacheEntry<T>;
    if (Date.now() - entry.fetchedAt < entry.ttlMs) return entry.data;
  }

  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as T;
  const entry: CacheEntry<T> = { fetchedAt: Date.now(), ttlMs, data };
  writeFileSync(file, JSON.stringify(entry));
  return data;
}

/** GET raw text (e.g. an HTML page) with the same UA + TTL disk cache. */
export async function getTextCached(
  url: string,
  ttlMs = 24 * 60 * 60 * 1000,
): Promise<string> {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = cachePath("text:" + url);

  if (existsSync(file)) {
    const entry = JSON.parse(readFileSync(file, "utf8")) as CacheEntry<string>;
    if (Date.now() - entry.fetchedAt < entry.ttlMs) return entry.data;
  }

  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
  });
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status} ${res.statusText}`);
  const data = await res.text();
  const entry: CacheEntry<string> = { fetchedAt: Date.now(), ttlMs, data };
  writeFileSync(file, JSON.stringify(entry));
  return data;
}
