// Pick the closest template pack from what the owner says the business does. Plain word matching:
// it runs before any AI model is connected, explains itself, and the person can always change it.
import { PACKS } from "./index";

/** Words that point at each pack. Each is matched at the start of a word ("rent" matches "rentals", not "current"). */
export const PACK_WORDS: Record<string, string[]> = {
  bookkeeping: ["bookkeep", "accounting", "accountant", "quickbooks", "qbo", "xero", "payroll", "reconcil", "ledger", "month-end", "1099", "cpa", "tax prep", "tax return", "financial statement", "p&l", "books for"],
  property: ["property", "properties", "rental", "rent", "renter", "tenant", "landlord", "lease", "leasing", "apartment", "real estate", "hoa", "airbnb", "short-term rental", "vacation rental", "units"],
};

export interface PackMatch { pack: string; words: string[]; sure: boolean }

export function matchPack(text: string): PackMatch {
  const t = ` ${text.toLowerCase().replace(/\s+/g, " ")} `;
  const scored = Object.entries(PACK_WORDS).map(([pack, words]) => {
    const hits = words.filter((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")}`).test(t));
    return { pack, words: hits };
  }).filter((s) => PACKS[s.pack] && s.words.length).sort((a, b) => b.words.length - a.words.length);
  if (!scored.length) return { pack: "blank", words: [], sure: false };
  const [best, next] = scored;
  return { pack: best.pack, words: best.words, sure: !next || best.words.length > next.words.length };
}
