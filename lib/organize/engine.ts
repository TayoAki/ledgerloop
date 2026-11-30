// Organize mail into the records a business already works on (clients, jobs, repair orders…).
// Borrowed from Timmy's projects: plain code decides where everything goes; nothing written in
// an email can steer it; a person's own corrections always win; and it never guesses between two
// equally good answers. No model is involved: groups are named after their company or person.
//
// The order every decision follows:
//   1. what a person said (a placement), always;
//   2. a record that claims the person themselves (person:jo@gmail.com);
//   3. a record that claims their company (org:acme.com): the company they were placed at, else their address's domain;
//   4. otherwise nowhere.

/** Free mail: an address here is a person, not a company. */
export const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "ymail.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "zoho.com", "comcast.net", "att.net", "verizon.net"]);
/** Senders that are machines, not people. */
const AUTOMATED = /^(no-?reply|do-?not-?reply|notifications?|notify|mailer-daemon|postmaster|bounces?|alerts?|billing|receipts?|invoices?|support|news(letter)?|marketing|info|hello|team|updates?)[@+.-]/i;

export const domainOf = (email: string) => email.toLowerCase().trim().split("@")[1] ?? "";
export const companyDomain = (email: string) => { const d = domainOf(email); return d && !FREE_MAIL.has(d) ? d : null; };
export const isAutomated = (email: string) => AUTOMATED.test(email.trim());
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s.trim());
export const isDomain = (s: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s.trim());

/** Who a key is, in words: "org:acme-plumbing.com" → "Acme Plumbing"; "person:jo@gmail.com" → their name, or "jo". */
export function nameForKey(key: string, names: Map<string, string> = new Map()): string {
  if (key.startsWith("org:")) {
    const label = key.slice(4).split(".").slice(0, -1).filter((p) => !["co", "com", "www"].includes(p)).pop() ?? key.slice(4);
    return label.split(/[-_]/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
  }
  if (key.startsWith("person:")) { const e = key.slice(7); return names.get(e) || e.split("@")[0]!; }
  return key.replace(/^topic:/, "");
}

/** Whose an address is: the person's own word first (placement), then the address's company, then the person. */
export function partyKey(email: string, companyOf: Map<string, string | null>): string {
  const e = email.toLowerCase().trim();
  if (companyOf.has(e)) return companyOf.get(e) ?? `person:${e}`;
  const d = companyDomain(e);
  return d ? `org:${d}` : `person:${e}`;
}

export interface Message { threadId: string; from: string; fromName?: string; to: string[]; cc: string[]; subject: string; at: number; outgoing: boolean; junk?: boolean }
export interface Thread { id: string; subject: string; last: number; people: string[] }
export interface Group { key: string; name: string; threads: Thread[]; people: { email: string; n: number }[] }

const JUNK_SUBJECT = /\b(unsubscribe|newsletter|receipt|your order|order (confirmation|#)|invoice #|password reset|verify your|webinar|% off|sale ends|promotion)\b/i;

/** Mail grouped by the outside party each thread is mostly with. People who wrote count twice. */
export function groupThreads(messages: Message[], mine: Set<string>, companyOf: Map<string, string | null>, opts: { min?: number; max?: number } = {}): Group[] {
  const myDomains = new Set([...mine].map(companyDomain).filter(Boolean) as string[]);
  const names = new Map<string, string>();
  const keyOf = (email: string): string | null => {
    const e = email.toLowerCase().trim();
    if (!isEmail(e) || mine.has(e) || isAutomated(e)) return null;
    const k = partyKey(e, companyOf);
    return k.startsWith("org:") && myDomains.has(k.slice(4)) ? null : k; // colleagues aren't a client
  };
  const byThread = new Map<string, Message[]>();
  for (const m of messages) { if (m.fromName && isEmail(m.from)) names.set(m.from.toLowerCase(), m.fromName); (byThread.get(m.threadId) ?? byThread.set(m.threadId, []).get(m.threadId)!).push(m); }
  const groups = new Map<string, Group>();
  for (const [id, msgs] of byThread) {
    msgs.sort((a, b) => a.at - b.at);
    const incoming = msgs.filter((m) => !m.outgoing);
    const newest = incoming.at(-1);
    if (newest?.junk || (newest && isAutomated(newest.from)) || JUNK_SUBJECT.test(msgs[0]!.subject)) continue;
    const weight = new Map<string, number>(), people = new Map<string, number>();
    for (const m of msgs) {
      for (const [addr, w] of [[m.from, m.outgoing ? 0 : 2] as const, ...[...m.to, ...m.cc].map((a) => [a, 1] as const)]) {
        const k = keyOf(addr);
        if (!k) continue;
        weight.set(k, (weight.get(k) ?? 0) + w);
        people.set(addr.toLowerCase().trim(), (people.get(addr.toLowerCase().trim()) ?? 0) + 1);
      }
    }
    const key = [...weight].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
    if (!key) continue;
    const g = groups.get(key) ?? groups.set(key, { key, name: "", threads: [], people: [] }).get(key)!;
    g.threads.push({ id, subject: msgs[0]!.subject.replace(/^((re|fw|fwd)\s*:\s*)+/i, "").trim() || "(no subject)", last: msgs.at(-1)!.at, people: [...people.keys()] });
    for (const [e, n] of people) { const p = g.people.find((x) => x.email === e); if (p) p.n += n; else g.people.push({ email: e, n }); }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, name: nameForKey(g.key, names), people: g.people.sort((a, b) => b.n - a.n), threads: g.threads.sort((a, b) => b.last - a.last) }))
    // A one-off thread isn't a client yet: at least two, unless a record already claims them (see matchRecords).
    .filter((g) => g.threads.length >= (opts.min ?? 2))
    .sort((a, b) => b.threads.length - a.threads.length || b.threads[0]!.last - a.threads[0]!.last)
    .slice(0, opts.max ?? 30);
}

/** A record the business already has, as the organizer sees it. */
export interface RecordRef { id: string; name: string; emails: string[] }
export interface Proposal extends Group { id: string; existing?: { id: string; name: string }; fresh: number }

/**
 * Offer each group as an addition to a record that's the same client, so a scan never proposes
 * "Acme" again when "Acme Plumbing" exists. A group with nothing new isn't shown.
 */
export function matchRecords(groups: Group[], records: RecordRef[], keysOf: Map<string, Set<string>>, recordOfThread: Map<string, string>) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const proposals: Proposal[] = [];
  let known = 0;
  groups.forEach((g, i) => {
    let best: RecordRef | null = null, bestScore = 0, tie = false;
    for (const r of records) {
      let score = 0;
      if (keysOf.get(r.id)?.has(g.key)) score += 3; // it already claims this company or person
      const emails = r.emails.map((e) => e.toLowerCase());
      if (g.key.startsWith("person:") && emails.includes(g.key.slice(7))) score += 3; // the record's own email
      if (g.key.startsWith("org:") && emails.some((e) => domainOf(e) === g.key.slice(4))) score += 3; // its email's company
      if (g.people.some((p) => emails.includes(p.email))) score += 1;
      const inIt = g.threads.filter((t) => recordOfThread.get(t.id) === r.id).length;
      if (inIt && inIt / g.threads.length >= 0.5) score += 2;
      const rn = norm(r.name), gn = norm(g.name);
      // "Acme" in "Acme Plumbing"; a domain's run-together name too ("bloomdental" is "Bloom Dental")
      const rc = rn.replace(/ /g, ""), gc = gn.replace(/ /g, "");
      if (gn && (rn === gn || rn.startsWith(gn + " ") || rn.includes(" " + gn + " ") || rn.endsWith(" " + gn) || (gc.length >= 4 && rc.startsWith(gc)))) score += 1.5;
      if (score > bestScore) { best = r; bestScore = score; tie = false; } else if (score === bestScore && score > 0) tie = true;
    }
    const fresh = g.threads.filter((t) => !recordOfThread.has(t.id)).length;
    if (!best || bestScore < 1.5 || tie) { if (fresh) proposals.push({ ...g, id: `g${i + 1}`, fresh }); return; }
    const b = best as RecordRef;
    if (!fresh && keysOf.get(b.id)?.has(g.key)) { known++; return; }
    proposals.push({ ...g, id: `g${i + 1}`, name: b.name, existing: { id: b.id, name: b.name }, fresh });
  });
  return { proposals, known };
}

/**
 * A new thread with no record: if every outside person on it belongs to exactly one record, it goes
 * there. A record that claims the person directly wins over one that claims their company. Two: don't guess.
 */
export function recordFor(participants: string[], mine: Set<string>, claims: Map<string, Set<string>>, companyOf: Map<string, string | null>): string | null {
  const myDomains = new Set([...mine].map(companyDomain).filter(Boolean) as string[]);
  const found = new Set<string>();
  let outside = 0;
  for (const raw of participants) {
    const e = raw.toLowerCase().trim();
    if (!isEmail(e) || mine.has(e) || isAutomated(e)) continue;
    const pk = partyKey(e, companyOf);
    if (pk.startsWith("org:") && myDomains.has(pk.slice(4))) continue;
    outside++;
    const own = claims.get(`person:${e}`);
    const via = own?.size ? own : claims.get(pk);
    for (const r of via ?? []) found.add(r); // someone who belongs to no record adds nothing
  }
  return outside && found.size === 1 ? [...found][0]! : null; // two claims: don't guess
}
