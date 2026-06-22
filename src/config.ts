import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(__dirname, "..");

// Load .env (Node 22+) so POESESSID etc. reach process.env. Safe if the file is absent.
try {
  (process as NodeJS.Process & { loadEnvFile?: (p: string) => void }).loadEnvFile?.(join(ROOT, ".env"));
} catch {
  /* no .env yet — live-trade tools will report it's missing */
}

export interface Budget {
  bankroll_divines: number;
  league: string;
  risk: { max_craft_fraction: number; min_expected_roi: number };
}

/** Load the hand-edited bankroll/budget file fresh each call so manual edits take effect live. */
export function loadBudget(): Budget {
  const raw = JSON.parse(readFileSync(join(ROOT, "config", "budget.json"), "utf8"));
  return {
    bankroll_divines: raw.bankroll_divines,
    league: raw.league,
    risk: raw.risk,
  };
}

export const USER_AGENT =
  process.env.POE_USER_AGENT ??
  "poe2artisan/0.1 (personal crafting tool; contact gabriel@thebrandingfarm.com)";

export const POESESSID = process.env.POESESSID ?? "";

export const REALM = "poe2";
export const TRADE_BASE = "https://www.pathofexile.com/api/trade2";
