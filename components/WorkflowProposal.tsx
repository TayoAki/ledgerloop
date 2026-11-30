"use client";

// A workflow the Assistant proposed in chat. Nothing exists until an owner or admin presses Add;
// then it's created exactly as the builder would, with its own tab, board and skill.
import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Workflow as WfIcon, Check, Info } from "lucide-react";
import { useDefs } from "@/lib/defs";
import { useActiveFirm } from "@/lib/firm";
import { useToast } from "@/components/ui/Toast";
import { APP_TOOLS, createWorkflow, resolveDraft, stepsFor, type WorkflowDraft } from "@/lib/workflowDraft";

export default function WorkflowProposal({ draft }: { draft: WorkflowDraft }) {
  const defs = useDefs();
  const firm = useActiveFirm();
  const router = useRouter();
  const toast = useToast((s) => s.show);
  const canAdd = firm.role !== "member";
  const { input, notes, problems } = useMemo(() => resolveDraft(draft, defs), [draft, defs]);
  const existing = defs.workflows.find((w) => w.custom && w.name.trim().toLowerCase() === input.name.trim().toLowerCase());
  const cat = typeof input.group === "number" ? defs.categories.find((c) => c.id === input.group)?.name : input.group.newCategory;
  const type = defs.recordTypes.find((t) => t.id === input.type);
  const steps = stepsFor(input);

  function add() {
    const { id, group } = createWorkflow(input);
    toast(`${input.name} added · it has its own page now`);
    router.push(`/categories/${group}?w=${id}`);
  }

  return (
    <section aria-label={`Proposed workflow: ${input.name}`} className="rounded-xl border border-brand/40 bg-white p-3 text-sm text-ink">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-brand"><WfIcon size={13} /> Proposed workflow</div>
      <div className="mt-1 font-semibold">{input.name}</div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-ink-faint">Category</dt><dd>{cat}{typeof input.group !== "number" && " (new)"}</dd>
        <dt className="text-ink-faint">Works on</dt><dd>{type ? `${type.plural}${input.stages.length ? ` at ${input.stages.join(", ")}` : ""}` : `The ${defs.pack === "bookkeeping" ? "firm" : "business"} itself`}</dd>
        <dt className="text-ink-faint">Starts</dt><dd>{input.trigger || "Run now"}</dd>
        <dt className="text-ink-faint">You approve</dt><dd>{input.approve || "Nothing: it only prepares work"}</dd>
        {input.guardrail && <><dt className="text-ink-faint">Rule</dt><dd>{input.guardrail}</dd></>}
        <dt className="text-ink-faint">Apps</dt><dd>{input.apps.length ? input.apps.map((a) => APP_TOOLS[a].label).join(", ") : "None"}</dd>
      </dl>
      <ol className="mt-2 space-y-0.5 text-xs">
        {steps.map((s, i) => <li key={i}><span className="text-ink-faint">{i + 1}.</span> <b>{s.label}</b>{s.detail && s.detail !== s.label ? ` · ${s.detail}` : ""}</li>)}
      </ol>
      <p className="mt-1 text-[11px] text-ink-faint">Each step becomes a column on its board.</p>
      {notes.map((n) => <p key={n} className="mt-1 flex gap-1 text-xs text-ink-soft"><Info size={12} className="mt-0.5 shrink-0" />{n}</p>)}
      {problems.map((n) => <p key={n} className="mt-1 text-xs text-red-700">{n}</p>)}
      <div className="mt-3">
        {existing ? (
          <Link href={`/categories/${existing.group}?w=${existing.id}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"><Check size={13} /> Added · open it</Link>
        ) : !canAdd ? (
          <p className="text-xs text-ink-soft">Ask an owner or admin to add it.</p>
        ) : (
          <button type="button" disabled={problems.length > 0} onClick={add} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-deep disabled:opacity-50"><WfIcon size={13} /> Add this workflow</button>
        )}
      </div>
    </section>
  );
}
