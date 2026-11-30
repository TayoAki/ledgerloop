// Pick the closest template pack from what the owner says the business does. Plain word matching:
// it runs before any AI model is connected, explains itself, and the person can always change it.
import { PACKS } from "./index";

/** Words for the built-in packs; imported packs bring their own `keywords`. */
export const PACK_WORDS: Record<string, string[]> = {
  bookkeeping: ["bookkeeping", "bookkeeper", "accounting", "accountant", "quickbooks", "qbo", "xero", "payroll", "reconciliation", "ledger", "month-end close", "1099", "cpa", "financial statements", "p&l", "books for"],
  property: ["property management", "property manager", "rental", "rent", "renter", "tenant", "landlord", "lease", "leasing", "apartment", "hoa", "airbnb", "short-term rental", "vacation rental", "units"],
};

// Words that say nothing about the kind of business, so a match on them alone means nothing.
const STOP = new Set(["we", "our", "the", "and", "for", "with", "that", "this", "from", "into", "about", "small", "family", "company", "business",
  "service", "services", "team", "help", "people", "client", "clients", "customer", "customers", "office", "local", "work", "manage", "management", "manager", "run", "runs", "monthly", "weekly", "daily", "home", "homes"]);

/** A rough stem, so "caterer", "catering" and "cater" meet: lowercase, common endings off. */
export function stem(w: string): string {
  let s = w.toLowerCase().replace(/'s$/, "");
  for (const end of ["ations", "ation", "ings", "ing", "ers", "er", "ies", "es", "ed", "s"]) {
    if (s.endsWith(end) && s.length - end.length >= 4) { s = end === "ies" ? s.slice(0, -3) + "y" : s.slice(0, -end.length); break; }
  }
  return s;
}
const words = (t: string) => t.toLowerCase().split(/[^a-z0-9&]+/).filter(Boolean).map(stem);
/** Same word, or one starts the other: "reconcil" / "reconciliation", "leas" / "lease"; never "shop" / "shopify". */
const same = (a: string, b: string) => {
  if (a === b) return true;
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  return l.startsWith(s) && (s.length >= 5 || (s.length >= 4 && l.length - s.length <= 1));
};

export interface PackMatch { pack: string; words: string[]; sure: boolean }

export function matchPack(text: string): PackMatch {
  const said = words(text);
  const has = (w: string) => said.some((s) => same(s, w));
  const scored = Object.values(PACKS).map((p) => {
    const phrases = p.keywords ?? PACK_WORDS[p.id] ?? [];
    let score = 0;
    const hits: string[] = [];
    const partial = new Set<string>();
    for (const ph of phrases) {
      const ws = words(ph);
      if (!ws.length) continue;
      // A whole phrase counts by its length, so "real estate agent" beats "real estate".
      if (ws.every(has)) { score += ws.length; hits.push(ph); continue; }
      for (const w of ws) if (w.length >= 3 && !STOP.has(w) && has(w)) partial.add(w);
    }
    // A single word is weaker evidence than a phrase; a longer, rarer word a little stronger ("attorney" over "plan").
    for (const w of partial) score += Math.min(0.7, 0.3 + 0.05 * w.length);
    const partWords = [...new Set([...partial].map((w) => text.toLowerCase().split(/[^a-z0-9&]+/).find((t) => same(stem(t), w)) ?? w))];
    return { pack: p.id, score, whole: hits.length > 0, words: [...hits, ...partWords.filter((w) => !hits.some((h) => h.includes(w)))] };
  }).filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
  if (!scored.length) return { pack: "blank", words: [], sure: false };
  const [best, next] = scored;
  // Sure only when a whole keyword phrase matched and nothing else came as close.
  return { pack: best.pack, words: best.words, sure: best.whole && (!next || best.score > next.score) };
}
