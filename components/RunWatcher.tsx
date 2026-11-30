"use client";

// Follows every run a Bot is still carrying out, from any page, and records its report when it
// finishes. Runs that wait on an approval keep being followed until they're decided.
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { useActiveFirm } from "@/lib/firm";
import { useToast } from "@/components/ui/Toast";

export default function RunWatcher() {
  const firm = useActiveFirm();
  const toast = useToast((s) => s.show);
  useEffect(() => {
    if (!firm.id) return;
    let alive = true;
    const started = new Map<string, number>();
    // A reply that's done but has no report yet may still be being written: wait until the same
    // text has come back three checks running (about 12 s) before taking it as the final word.
    const unreported = new Map<string, { text: string; seen: number }>();
    const tick = async () => {
      const open = useStore.getState().runs.filter((r) => r.agent && (r.agent.status === "running" || r.agent.status === "waiting"));
      for (const r of open) {
        if (!alive) return;
        const a = r.agent!;
        if (!started.has(r.id)) started.set(r.id, Date.now());
        try {
          const res = await fetch(`/api/assistant/${encodeURIComponent(firm.id)}/runs/${a.conversationId}?mid=${encodeURIComponent(a.messageId)}`, { cache: "no-store" });
          if (!res.ok) continue;
          const s = await res.json();
          if (s.status === "pending" && Date.now() - started.get(r.id)! > 90_000 && a.status === "running") {
            useStore.getState().updateAgentRun(r.id, { status: "failed", text: "the Bot didn't answer. Check its AI model key on the OpenBot server." });
            toast(`${a.botName} didn't answer`);
          } else if (s.status === "done" && !s.report && (() => {
            const prev = unreported.get(r.id);
            const seen = prev && prev.text === s.text ? prev.seen + 1 : 1;
            unreported.set(r.id, { text: s.text ?? "", seen });
            return seen < 3;
          })()) {
            /* still settling */
          } else if (s.status === "done" || s.status === "failed" || s.status === "waiting") {
            if (s.status !== a.status) {
              useStore.getState().updateAgentRun(r.id, { status: s.status, report: s.report ?? undefined, text: s.text, reason: s.reason });
              if (s.status === "done") toast(`${a.botName} finished · report saved on the workflow`);
              if (s.status === "waiting") toast(`${a.botName} is waiting for your approval`);
            }
          }
        } catch { /* try again next tick */ }
      }
    };
    const t = setInterval(tick, 4000);
    void tick();
    return () => { alive = false; clearInterval(t); };
  }, [firm.id, toast]);
  return null;
}
