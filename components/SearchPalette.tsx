"use client";

// Search or jump to anything: workflows, your clients or jobs, review items, SOPs, mail, categories,
// settings and actions. Results are grouped and ranked (a name that starts with what you typed
// first). Anything that reads like a question can go straight to the Assistant.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { create } from "zustand";
import { Search, Workflow, Users, Inbox, FileText, Database, Mail, Layers, Settings, Plus, Sparkles, CornerDownLeft } from "lucide-react";
import { useWorkflows, useCategories, useDefs } from "@/lib/defs";
import { useStore } from "@/lib/store";
import { useActiveFirm } from "@/lib/firm";
import { useAssistant } from "@/components/AssistantPanel";
import { useMail } from "@/components/RecordMail";
import { cn } from "@/lib/cn";

export const useSearch = create<{ open: boolean; setOpen: (v: boolean) => void }>((set) => ({ open: false, setOpen: (open) => set({ open }) }));

type Hit = { group: string; icon: typeof Search; label: string; sub?: string; href?: string; run?: () => void; score: number; name?: string };
const GROUPS = ["Actions", "Workflows", "Records", "Needs you", "Categories", "SOPs", "Mail", "Settings & pages", "Ask"];

/** 3: starts with it · 2: a word starts with it · 1: contains it · 0: no match. Every word typed must match. */
function rank(text: string, q: string): number {
  const t = text.toLowerCase();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  let total = 0;
  for (const w of words) {
    const s = t.startsWith(w) ? 3 : new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(t) ? 2 : t.includes(w) ? 1 : 0;
    if (!s) return 0;
    total += s;
  }
  return total / words.length;
}

export default function SearchPalette() {
  const workflows = useWorkflows();
  const categories = useCategories();
  const defs = useDefs();
  const firm = useActiveFirm();
  const { open, setOpen } = useSearch();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const router = useRouter();
  const clients = useStore((s) => s.clients);
  const records = useStore((s) => s.records ?? []);
  const queue = useStore((s) => s.queue);
  const mail = useMail((s) => (s.firmId === firm.id ? s.data?.threads ?? [] : []));
  const loadMail = useMail((s) => s.load);
  const ask = useAssistant((s) => s.ask);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [setOpen]);
  useEffect(() => { if (open) { setQ(""); setIdx(0); if (firm.id) void loadMail(firm.id); } }, [open, firm.id, loadMail]);

  const typeName = (id: string) => defs.recordTypes.find((t) => t.id === id)?.name ?? "Record";
  const results = useMemo(() => {
    const t = q.trim();
    const all: Hit[] = [
      { group: "Actions", icon: Plus, label: "New workflow", sub: "Describe it and it gets its own tab", href: "/build", score: 0 },
      { group: "Actions", icon: Mail, label: `Find ${(defs.recordTypes[0]?.plural ?? "clients").toLowerCase()} in your mail`, sub: "Mail", href: "/mail", score: 0 },
      { group: "Actions", icon: FileText, label: "Print the SOP handbook", sub: "SOPs & docs", href: "/docs/handbook", score: 0 },
      ...workflows.map((w) => ({ group: "Workflows", icon: Workflow, label: `${w.code} ${w.name}`, name: w.name, sub: w.trigger, href: `/workflows/${w.id}`, score: 0 })),
      ...clients.map((c) => ({ group: "Records", icon: Users, label: c.name, sub: `Client · ${c.stage}${c.niche ? ` · ${c.niche}` : ""}`, href: `/clients/${c.id}`, score: 0 })),
      ...records.map((r) => ({ group: "Records", icon: Database, label: r.name, sub: `${typeName(r.typeId)} · ${r.stage}`, href: `/records/${r.typeId}`, score: 0 })),
      ...queue.filter((x) => x.status !== "done").map((x) => ({ group: "Needs you", icon: Inbox, label: x.title, sub: x.summary, href: `/?item=${x.id}`, score: 0 })),
      ...categories.map((c) => ({ group: "Categories", icon: Layers, label: `${c.id}. ${c.name}`, sub: `${workflows.filter((w) => w.group === c.id).length} workflows`, href: `/categories/${c.id}`, score: 0 })),
      ...workflows.map((w) => ({ group: "SOPs", icon: FileText, label: `SOP ${w.code} ${w.name}`, sub: "Written from the workflow", href: `/docs/${w.id}`, score: 0 })),
      ...mail.slice(0, 300).map((m) => ({ group: "Mail", icon: Mail, label: m.subject, sub: m.people.slice(0, 2).join(", "), href: "/mail", score: 0 })),
      ...([["Review queue", "/", "Home"], ["All workflows", "/workflows", "Map of every workflow"], ["Records", "/records", "Everything your workflows work on"], ["Mail", "/mail", "Mail filed under your records"], ["SOPs & docs", "/docs", "One SOP per workflow"],
        ["Settings › Firm", "/settings?section=Firm", "Name, time zone, what the business does"], ["Settings › Team", "/settings?section=Team", "Invite people"], ["Settings › Connections", "/settings?section=Connections", "Gmail, QuickBooks"], ["Billing", "/billing", "Plan and payment"]] as const)
        .map(([l, h, sub]) => ({ group: "Settings & pages", icon: Settings, label: l, sub, href: h, score: 0 })),
    ];
    if (!t) {
      // Nothing typed: what's waiting, then where to go.
      return [...all.filter((h) => h.group === "Needs you").slice(0, 3), ...all.filter((h) => h.group === "Actions"), ...all.filter((h) => h.group === "Categories"), ...all.filter((h) => h.group === "Settings & pages").slice(0, 5)];
    }
    // A workflow's code ("1.1") finds it first.
    // The whole phrase counts most: a name that is exactly what was typed, then one that contains it.
    const tl = t.toLowerCase();
    const phrase = (h: Hit) => { const n = (h.name ?? h.label).toLowerCase(); return n === tl ? 6 : n.startsWith(tl) ? 3 : n.includes(tl) ? 1.5 : 0; };
    const hits = all.map((h) => ({ ...h, score: Math.max(rank(h.name ?? h.label, t) * 2, rank(h.label, t) * 2, rank(h.sub ?? "", t)) + phrase(h) + (h.group === "Workflows" && h.label.startsWith(t + " ") ? 10 : 0) }))
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score || GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
    const capped: Hit[] = [];
    const per: Record<string, number> = {};
    for (const h of hits) { if ((per[h.group] = (per[h.group] ?? 0) + 1) <= 5) capped.push(h); if (capped.length >= 14) break; }
    // Always offer to ask the Assistant, first when nothing matched.
    const askHit: Hit = { group: "Ask", icon: Sparkles, label: `Ask the Assistant: "${t}"`, sub: "It sees the page you're on", run: () => ask(t), score: 0 };
    return capped.length ? [...capped, askHit] : [askHit];
  }, [q, clients, records, queue, workflows, categories, mail, defs]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;
  const go = (h: Hit) => { setOpen(false); if (h.run) h.run(); else if (h.href) router.push(h.href); };
  let lastGroup = "";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 p-4 pt-[12vh]" onMouseDown={() => setOpen(false)}>
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-paper-line bg-paper-card shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-paper-line px-4">
          <Search size={16} className="text-ink-faint" />
          <input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setIdx(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === "Enter" && results[idx]) go(results[idx]!);
            }}
            placeholder={`Search ${(defs.recordTypes[0]?.plural ?? "clients").toLowerCase()}, workflows, SOPs, mail… or ask a question`}
            aria-label="Search"
            className="h-12 flex-1 bg-transparent text-sm outline-none"
          />
          <kbd className="rounded border border-paper-line px-1.5 text-[10px] text-ink-faint">Esc</kbd>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-1.5" role="listbox" aria-label="Results">
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? (lastGroup = r.group) : null;
            return (
              <div key={r.group + (r.href ?? "") + r.label + i}>
                {header && <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{!q.trim() && header === "Needs you" ? "Waiting on you" : !q.trim() && header === "Categories" ? "Your work" : header}</div>}
                <button type="button" role="option" aria-selected={i === idx} data-group={r.group} onMouseEnter={() => setIdx(i)} onClick={() => go(r)}
                  className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", i === idx && "bg-paper-sunk")}>
                  <r.icon size={15} className={cn("shrink-0", r.group === "Ask" ? "text-brand" : "text-ink-faint")} />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm">{r.label}</span>{r.sub && <span className="block truncate text-xs text-ink-faint">{r.sub}</span>}</span>
                  {i === idx && <CornerDownLeft size={13} className="shrink-0 text-ink-faint" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex gap-4 border-t border-paper-line px-4 py-2 text-[11px] text-ink-faint"><span>↑↓ to move</span><span>Enter to open</span><span>Esc to close</span><span className="ml-auto">⌘K anywhere</span></div>
      </div>
    </div>
  );
}
