"use client";
// For a workflow the firm wrote: its skill (the Bot's instructions for it), the Bot that runs it,
// and removing it. Built-in workflows use their pack's skills instead.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Card, SectionTitle, Button } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/lib/store";
import { useWorkflowDef } from "@/lib/defs";
import { useActiveFirm } from "@/lib/firm";
import { currentBot } from "@/lib/connectors";

export default function CustomSkillCard({ wfId }: { wfId: string }) {
  const wf = useWorkflowDef(wfId);
  const firm = useActiveFirm();
  const toast = useToast((s) => s.show);
  const router = useRouter();
  const [text, setText] = useState(wf?.skill?.instructions ?? "");
  const [bot, setBot] = useState(currentBot(wf?.botId));
  const [bots, setBots] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { setText(wf?.skill?.instructions ?? ""); setBot(currentBot(wf?.botId)); }, [wfId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!firm.id) return;
    fetch(`/api/assistant/${encodeURIComponent(firm.id)}`).then((r) => r.json()).then((s) => setBots((s.bots ?? []).filter((b: { id: string }) => b.id !== "checker"))).catch(() => {});
  }, [firm.id]);
  if (!wf?.skill) return null;
  const admin = firm.role !== "member";
  const changed = text !== wf.skill.instructions || bot !== currentBot(wf.botId);
  return (
    <Card className="space-y-3">
      <SectionTitle>{wf.custom ? "Your skill for this workflow" : "This workflow's skill"}</SectionTitle>
      <p className="text-xs text-ink-soft">These are the Bot&apos;s instructions for this workflow, sent with every run. Saved methods from good runs are added on top.</p>
      <textarea aria-label="Skill instructions" rows={8} disabled={!admin} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-lg border border-paper-line px-3 py-2 text-sm disabled:bg-paper-sunk" />
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm">Bot <select aria-label="Runs on Bot" disabled={!admin} value={bot} onChange={(e) => setBot(e.target.value)} className="ml-1 rounded-lg border border-paper-line px-2 py-1.5 text-sm">
          {(bots.length ? bots : [{ id: bot, name: bot }]).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
        {admin && <Button variant="primary" disabled={!changed || text.trim().length < 20} onClick={() => { useStore.getState().updateWorkflowDef(wfId, { skill: { ...wf.skill!, instructions: text.trim() }, botId: bot }); toast("Skill saved"); }}>Save skill</Button>}
        {admin && wf.custom && <Button variant="danger" className="ml-auto" onClick={() => { if (window.confirm(`Delete ${wf.name}? Its page and board go too; past runs stay in the history.`)) { useStore.getState().deleteWorkflow(wfId); toast("Workflow deleted"); router.push(`/categories/${wf.group}`); } }}><Trash2 size={13} /> Delete workflow</Button>}
      </div>
    </Card>
  );
}
