// Mail into records, on the server. Reads the firm's records from its saved data (never writes
// them: the screen creates records through the normal save), and keeps only what Timmy keeps on
// the server: filed threads, whose mail goes where, and what a person said.
import { db } from "./db";
import { HttpError } from "./access";
import { mailSourceFor } from "./mailSource";
import { groupThreads, matchRecords, recordFor, partyKey, isEmail, isDomain, companyDomain, type Message, type RecordRef, type Proposal } from "@/lib/organize/engine";

type Firm = { id: string; plan: string };
const SCAN_DAYS = 90, SYNC_DAYS = 14, STALE_MS = 15 * 60e3;

/** The records mail can be filed under: a bookkeeping firm's clients, or the main kind of record. */
export async function recordsOf(firmId: string): Promise<{ records: RecordRef[]; typeName: string; typeId: string }> {
  const s = await db.firmState.findUnique({ where: { firmId } });
  const d = (s?.data ?? {}) as { defs?: { pack?: string; recordTypes?: { id: string; name: string; plural: string; fields?: { key: string; type: string }[] }[] }; clients?: { id: string; name: string; email?: string }[]; records?: { id: string; typeId: string; name: string; fields?: Record<string, string> }[] };
  const types = d.defs?.recordTypes ?? [];
  const main = types[0];
  if (!d.defs || d.defs.pack === "bookkeeping" || main?.id === "client" && d.clients?.length) {
    return { typeId: "client", typeName: "Client", records: (d.clients ?? []).map((c) => ({ id: c.id, name: c.name, emails: c.email ? [c.email] : [] })) };
  }
  const emailKeys = new Set((main?.fields ?? []).filter((f) => f.type === "email").map((f) => f.key));
  return {
    typeId: main?.id ?? "item", typeName: main?.name ?? "Record",
    records: (d.records ?? []).filter((r) => r.typeId === main?.id).map((r) => ({ id: r.id, name: r.name, emails: Object.entries(r.fields ?? {}).filter(([k, v]) => emailKeys.has(k) || isEmail(v)).map(([, v]) => v.trim().toLowerCase()).filter(isEmail) })),
  };
}

async function context(firmId: string) {
  const [placements, keys, threads, members] = await Promise.all([
    db.placement.findMany({ where: { firmId } }),
    db.recordKey.findMany({ where: { firmId } }),
    db.mailThread.findMany({ where: { firmId }, select: { threadId: true, recordId: true, filedBy: true } }),
    db.membership.findMany({ where: { firmId }, include: { user: { select: { email: true } } } }),
  ]);
  const companyOf = new Map(placements.filter((p) => p.kind === "company").map((p) => [p.subject.slice(7), p.target]));
  const claims = new Map<string, Set<string>>(), keysOf = new Map<string, Set<string>>();
  for (const k of keys) { (claims.get(k.key) ?? claims.set(k.key, new Set()).get(k.key)!).add(k.recordId); (keysOf.get(k.recordId) ?? keysOf.set(k.recordId, new Set()).get(k.recordId)!).add(k.key); }
  const recordOfThread = new Map(threads.filter((t) => t.recordId).map((t) => [t.threadId, t.recordId!]));
  const heldThreads = new Set(placements.filter((p) => p.kind === "record").map((p) => p.subject.slice(7)));
  const mine = new Set(members.map((m) => m.user.email.toLowerCase()));
  return { companyOf, claims, keysOf, recordOfThread, heldThreads, mine };
}

export const audit = (firmId: string, actor: string, action: string, detail: object = {}) => db.auditEvent.create({ data: { firmId, actor, action, detail } });

/** Keep thread headers so filing and the record pages don't need the mailbox again. */
async function remember(firmId: string, messages: Message[], mine: Set<string>) {
  const by = new Map<string, Message[]>();
  for (const m of messages) (by.get(m.threadId) ?? by.set(m.threadId, []).get(m.threadId)!).push(m);
  for (const [threadId, msgs] of by) {
    msgs.sort((a, b) => a.at - b.at);
    if (msgs.at(-1)?.junk) continue;
    const people = [...new Set(msgs.flatMap((m) => [m.from, ...m.to, ...m.cc]).map((e) => e.toLowerCase().trim()).filter((e) => isEmail(e) && !mine.has(e)))];
    const subject = (msgs[0]!.subject.replace(/^((re|fw|fwd)\s*:\s*)+/i, "").trim() || "(no subject)").slice(0, 300);
    await db.mailThread.upsert({
      where: { firmId_threadId: { firmId, threadId } },
      create: { firmId, threadId, subject, people, lastAt: new Date(msgs.at(-1)!.at) },
      update: { subject, people, lastAt: new Date(msgs.at(-1)!.at) },
    });
  }
}

export async function startScan(firm: Firm, actor: string) {
  const running = await db.organizeScan.findFirst({ where: { firmId: firm.id, status: "running" }, orderBy: { startedAt: "desc" } });
  if (running && Date.now() - +running.startedAt < STALE_MS) throw new HttpError(409, "A scan is already running.");
  if (running) await db.organizeScan.update({ where: { id: running.id }, data: { status: "failed", error: "Took too long" } });
  const source = await mailSourceFor(firm);
  if (!source) throw new HttpError(409, "Connect Gmail in Settings › Connections first.");
  const scan = await db.organizeScan.create({ data: { firmId: firm.id, status: "running" } });
  try {
    const messages = await source.list(SCAN_DAYS);
    const ctx = await context(firm.id);
    if (source.address) ctx.mine.add(source.address.toLowerCase());
    await remember(firm.id, messages, ctx.mine);
    const { records } = await recordsOf(firm.id);
    const groups = groupThreads(messages, ctx.mine, ctx.companyOf);
    const { proposals, known } = matchRecords(groups, records, ctx.keysOf, ctx.recordOfThread);
    await audit(firm.id, actor, "scan", { messages: messages.length, proposals: proposals.length, known });
    return db.organizeScan.update({ where: { id: scan.id }, data: { status: "ready", proposals: proposals as unknown as object, known } });
  } catch (e) {
    await db.organizeScan.update({ where: { id: scan.id }, data: { status: "failed", error: String((e as Error).message).slice(0, 300) } });
    throw new HttpError(502, `Couldn't read the mail: ${(e as Error).message}`.slice(0, 200));
  }
}

/** Choices from the review screen, with any new records already created (and saved) by the screen. */
export interface Choice { id: string; recordId: string | null }

export async function applyScan(firm: Firm, actor: string, scanId: string, choices: Choice[]) {
  const scan = await db.organizeScan.findFirst({ where: { id: scanId, firmId: firm.id } });
  if (!scan) throw new HttpError(404, "No such scan.");
  if (scan.status !== "ready") throw new HttpError(409, "This scan was already kept, or hasn't finished.");
  const proposals = scan.proposals as unknown as Proposal[];
  const byId = new Map(proposals.map((p) => [p.id, p]));
  const { records } = await recordsOf(firm.id);
  const known = new Set(records.map((r) => r.id));
  const seen = new Set<string>();
  for (const c of choices) {
    if (!byId.has(c.id) || seen.has(c.id)) throw new HttpError(400, "That choice isn't one this scan found.");
    seen.add(c.id);
    if (c.recordId && !known.has(c.recordId)) throw new HttpError(409, "A record isn't saved yet. Try again in a moment.");
  }
  const ctx = await context(firm.id);
  let filed = 0, kept = 0;
  await db.$transaction(async (tx) => {
    for (const c of choices) {
      if (!c.recordId) continue;
      const p = byId.get(c.id)!;
      kept++;
      for (const t of p.threads) {
        if (ctx.recordOfThread.has(t.id) || ctx.heldThreads.has(t.id)) continue; // a thread already filed, or placed by a person, stays
        await tx.mailThread.updateMany({ where: { firmId: firm.id, threadId: t.id, recordId: null }, data: { recordId: c.recordId, filedBy: "scan" } });
        filed++;
      }
      await tx.recordKey.upsert({ where: { firmId_key_recordId: { firmId: firm.id, key: p.key, recordId: c.recordId } }, create: { firmId: firm.id, key: p.key, recordId: c.recordId }, update: {} });
    }
    // Clear what the scan found: it quotes subjects and addresses.
    await tx.organizeScan.update({ where: { id: scan.id }, data: { status: "applied", proposals: [] } });
  });
  await audit(firm.id, actor, "keep", { kept, filed });
  return { kept, filed };
}

/** File new mail: a thread with no record goes to the one record that claims everyone outside on it. */
export async function syncMail(firm: Firm, actor: string, force = false) {
  const f = await db.firm.findUnique({ where: { id: firm.id }, select: { mailSyncedAt: true } });
  if (!force && f?.mailSyncedAt && Date.now() - +f.mailSyncedAt < 5 * 60e3) return { filed: 0, skipped: true };
  const source = await mailSourceFor(firm);
  if (!source) return { filed: 0, connected: false };
  const messages = await source.list(SYNC_DAYS);
  const ctx = await context(firm.id);
  if (source.address) ctx.mine.add(source.address.toLowerCase());
  await remember(firm.id, messages, ctx.mine);
  const filed = await fileUnfiled(firm.id, ctx);
  await db.firm.update({ where: { id: firm.id }, data: { mailSyncedAt: new Date() } });
  if (filed) await audit(firm.id, actor, "file", { filed });
  return { filed };
}

async function fileUnfiled(firmId: string, ctx: Awaited<ReturnType<typeof context>>, onlyFor?: string) {
  const open = await db.mailThread.findMany({ where: { firmId, recordId: null } });
  let filed = 0;
  for (const t of open) {
    if (ctx.heldThreads.has(t.threadId)) continue; // a person put it in no record
    const r = recordFor(t.people, ctx.mine, ctx.claims, ctx.companyOf);
    if (!r || (onlyFor && r !== onlyFor)) continue;
    await db.mailThread.update({ where: { firmId_threadId: { firmId, threadId: t.threadId } }, data: { recordId: r, filedBy: "auto" } });
    filed++;
  }
  return filed;
}

// ── Corrections: what a person says, kept as placements that win from then on ─────────────

export async function placeThread(firmId: string, actor: string, threadId: string, recordId: string | null) {
  const t = await db.mailThread.findUnique({ where: { firmId_threadId: { firmId, threadId } } });
  if (!t) throw new HttpError(404, "No such conversation.");
  if (recordId && !(await recordsOf(firmId)).records.some((r) => r.id === recordId)) throw new HttpError(404, "No such record.");
  await db.mailThread.update({ where: { firmId_threadId: { firmId, threadId } }, data: { recordId, filedBy: "person" } });
  await db.placement.upsert({ where: { firmId_subject_kind: { firmId, subject: `thread:${threadId}`, kind: "record" } }, create: { firmId, subject: `thread:${threadId}`, kind: "record", target: recordId, setBy: actor }, update: { target: recordId, setBy: actor, setAt: new Date() } });
  await audit(firmId, actor, "place-thread", { threadId, recordId });
}

export async function placePerson(firmId: string, actor: string, email: string, domain: string | null) {
  if (!isEmail(email)) throw new HttpError(400, "Which person?");
  if (domain && !isDomain(domain.toLowerCase())) throw new HttpError(400, "A company is its web address, such as acme.com.");
  const subject = `person:${email.toLowerCase().trim()}`;
  await db.placement.upsert({ where: { firmId_subject_kind: { firmId, subject, kind: "company" } }, create: { firmId, subject, kind: "company", target: domain ? `org:${domain.toLowerCase()}` : null, setBy: actor }, update: { target: domain ? `org:${domain.toLowerCase()}` : null, setBy: actor, setAt: new Date() } });
  await audit(firmId, actor, "place-person", { email, company: domain });
}

/** A person or company in a record, or out of it. In: their unfiled mail is filed now, and new mail after. */
export async function setBelongs(firmId: string, actor: string, subject: string, recordId: string, on: boolean) {
  const ok = subject.startsWith("person:") ? isEmail(subject.slice(7)) : subject.startsWith("org:") ? isDomain(subject.slice(4)) : false;
  if (!ok) throw new HttpError(400, "That should be a person's email or a company's web address.");
  if (!(await recordsOf(firmId)).records.some((r) => r.id === recordId)) throw new HttpError(404, "No such record.");
  let filed = 0;
  if (!on) await db.recordKey.deleteMany({ where: { firmId, recordId, key: subject } });
  else {
    await db.recordKey.upsert({ where: { firmId_key_recordId: { firmId, key: subject, recordId } }, create: { firmId, key: subject, recordId }, update: {} });
    filed = await fileUnfiled(firmId, await context(firmId), recordId);
  }
  await audit(firmId, actor, on ? "claim" : "unclaim", { subject, recordId, filed });
  return { filed };
}

/** Everything that points at one record moves to another; the screen then removes the first. */
export async function mergeRecords(firmId: string, actor: string, from: string, into: string) {
  if (from === into) throw new HttpError(400, "A record can't be merged into itself.");
  const ids = new Set((await recordsOf(firmId)).records.map((r) => r.id));
  if (!ids.has(from) || !ids.has(into)) throw new HttpError(404, "No such record.");
  const moved = await db.$transaction(async (tx) => {
    const t = await tx.mailThread.updateMany({ where: { firmId, recordId: from }, data: { recordId: into } });
    for (const k of await tx.recordKey.findMany({ where: { firmId, recordId: from } })) {
      await tx.recordKey.upsert({ where: { firmId_key_recordId: { firmId, key: k.key, recordId: into } }, create: { firmId, key: k.key, recordId: into }, update: {} });
    }
    await tx.recordKey.deleteMany({ where: { firmId, recordId: from } });
    await tx.placement.updateMany({ where: { firmId, kind: "record", target: from }, data: { target: into } });
    return t.count;
  });
  await audit(firmId, actor, "merge", { from, into, threads: moved });
  return { threads: moved };
}

/** What the screens show: a record's mail and keys, and the people seen with where their mail goes. */
export async function overview(firmId: string) {
  const ctx = await context(firmId);
  const [threads, keys, lastScan, sync] = await Promise.all([
    db.mailThread.findMany({ where: { firmId }, orderBy: { lastAt: "desc" }, take: 500 }),
    db.recordKey.findMany({ where: { firmId } }),
    db.organizeScan.findFirst({ where: { firmId }, orderBy: { startedAt: "desc" } }),
    db.firm.findUnique({ where: { id: firmId }, select: { mailSyncedAt: true } }),
  ]);
  const people = new Map<string, { email: string; threads: number; company: string | null; placed: boolean }>();
  for (const t of threads) for (const e of t.people) {
    const p = people.get(e) ?? { email: e, threads: 0, company: null, placed: ctx.companyOf.has(e) };
    p.threads++;
    const k = partyKey(e, ctx.companyOf);
    p.company = k.startsWith("org:") ? k.slice(4) : null;
    people.set(e, p);
  }
  return {
    threads: threads.map((t) => ({ id: t.threadId, subject: t.subject, people: t.people, lastAt: t.lastAt, recordId: t.recordId, filedBy: t.filedBy })),
    keys: keys.map((k) => ({ recordId: k.recordId, key: k.key })),
    people: [...people.values()].sort((a, b) => b.threads - a.threads).slice(0, 200).map((p) => ({ ...p, goesTo: [...(ctx.claims.get(`person:${p.email}`) ?? ctx.claims.get(p.company ? `org:${p.company}` : "") ?? [])] })),
    scan: lastScan ? { id: lastScan.id, status: lastScan.status, startedAt: lastScan.startedAt, error: lastScan.error, known: lastScan.known, proposals: lastScan.status === "ready" ? lastScan.proposals : [] } : null,
    syncedAt: sync?.mailSyncedAt ?? null,
  };
}
