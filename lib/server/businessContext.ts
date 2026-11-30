// A short, trusted summary of the business for the Assistant's chat: read from the firm's saved
// data on the server, so nothing a browser sends can change who the Assistant thinks it works for.
// It is labelled as information, never instructions.
import { db } from "./db";

type Defs = { pack?: string; product?: string; categories?: { id: number; name: string }[]; recordTypes?: { id: string; plural: string; stages: string[] }[]; workflows?: { id: string; code: string; name: string; group: number; custom?: boolean }[] };
type Data = { defs?: Defs; wf?: Record<string, { enabled?: boolean }>; queue?: { status: string }[]; clients?: { stage: string }[]; records?: { typeId: string; stage: string }[] };

export async function businessContext(firm: { id: string; name: string; about?: string | null; pack?: string | null }): Promise<string> {
  const s = await db.firmState.findUnique({ where: { firmId: firm.id } });
  const d = (s?.data ?? {}) as Data;
  const defs = d.defs ?? {};
  const lines = [`Business: ${firm.name}${defs.product ? ` (the app calls itself ${defs.product})` : ""}. Template: ${defs.pack ?? firm.pack ?? "bookkeeping"}.`];
  if (firm.about) lines.push(`What it does, in the owner's words: ${firm.about}`);
  const wfs = defs.workflows ?? [];
  if (defs.categories?.length) lines.push(`Categories: ${defs.categories.map((c) => c.name).join(", ")}.`);
  if (defs.recordTypes?.length) lines.push(`Kinds of record and their stages: ${defs.recordTypes.map((t) => `${t.plural} (${t.stages.join(" → ")})`).join("; ")}.`);
  for (const c of defs.categories ?? []) {
    const list = wfs.filter((w) => w.group === c.id).map((w) => `${w.code} ${w.name}${d.wf?.[w.id]?.enabled ? " (on)" : ""}${w.custom ? " (theirs)" : ""}`);
    if (list.length) lines.push(`${c.id}. ${c.name}: ${list.join("; ")}`);
  }
  const counts = (defs.recordTypes ?? []).map((t) => {
    const items = t.id === "client" ? d.clients ?? [] : (d.records ?? []).filter((r) => r.typeId === t.id);
    if (!items.length) return null;
    const by = t.stages.map((st) => [st, items.filter((r) => r.stage === st).length] as const).filter(([, n]) => n).map(([st, n]) => `${n} ${st}`);
    return `${t.plural}: ${items.length} (${by.join(", ")})`;
  }).filter(Boolean);
  if (counts.length) lines.push(counts.join(". "));
  lines.push(`Waiting on the owner's review: ${(d.queue ?? []).filter((q) => q.status === "pending").length} items.`);
  let out = lines.join("\n");
  if (out.length > 3500) out = out.slice(0, 3500) + "…";
  return out;
}
