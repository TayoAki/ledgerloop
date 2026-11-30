"use client";

// A workflow's SOP, written by the app from the firm's own definition: what starts it, what it
// works on, its steps (as edited on the canvas), where a person approves, the rule it never breaks,
// the apps it uses, the instructions the Assistant follows, and the method saved from a good run.
// Nothing here is a link out: every firm reads its own SOPs inside the app, and can print them.
import Link from "next/link";
import { useStore } from "@/lib/store";
import { useDefs, useWorkflowDef } from "@/lib/defs";
import { skillFor, connectorsFor } from "@/lib/connectors";
import { autonomyLabel } from "@/data/workflows";
import { cn } from "@/lib/cn";

const KIND: Record<string, string> = { trigger: "Starts", agent: "Assistant", tool: "In an app", approval: "You approve", guardrail: "Check", branch: "Decision" };

export function SopBody({ id, compact = false }: { id: string; compact?: boolean }) {
  const wf = useWorkflowDef(id);
  const defs = useDefs();
  const st = useStore((s) => s.wf[id]);
  if (!wf) return null;
  const steps = st?.steps?.length ? st.steps : wf.steps;
  const cat = defs.categories.find((c) => c.id === wf.group);
  const type = wf.appliesTo?.type && wf.appliesTo.type !== "firm" ? defs.recordTypes.find((t) => t.id === wf.appliesTo!.type) : null;
  const skill = skillFor(wf);
  const apps = connectorsFor(wf);
  const playbook = st?.playbook;
  return (
    <article className={cn("sop space-y-5 text-sm leading-relaxed", compact && "break-before-page")} data-sop={id}>
      <header>
        <div className="text-xs font-medium uppercase tracking-wide text-ink-faint">SOP {wf.code} · {cat?.name ?? "Workflow"}</div>
        <h2 className="text-xl font-semibold">{wf.name}</h2>
        {skill?.summary && <p className="text-ink-soft">{skill.summary}</p>}
      </header>
      <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1.5 rounded-lg border border-paper-line p-3">
        <dt className="text-ink-soft">Starts when</dt><dd>{wf.trigger}</dd>
        <dt className="text-ink-soft">Works on</dt><dd>{type ? `${type.plural} at ${(wf.appliesTo?.stages ?? []).join(", ") || "any stage"}` : `The ${defs.pack === "bookkeeping" ? "firm" : "business"} itself`}</dd>
        <dt className="text-ink-soft">A person approves</dt><dd>{wf.approve}</dd>
        <dt className="text-ink-soft">Never</dt><dd>{wf.guardrail}</dd>
        <dt className="text-ink-soft">Apps</dt><dd>{apps.length ? apps.map((a) => a.name).join(", ") : wf.connects?.join(", ") || "None"}</dd>
        <dt className="text-ink-soft">Autonomy</dt><dd>{autonomyLabel[st?.autonomy ?? wf.autonomy]}{st ? (st.enabled ? " · on" : " · off") : ""}</dd>
      </dl>
      <section>
        <h3 className="mb-2 font-semibold">Steps</h3>
        <ol className="space-y-1.5">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-5 shrink-0 text-right font-medium text-ink-faint">{i + 1}.</span>
              <span><b>{s.label}</b> <span className={cn("ml-1 rounded px-1.5 py-0.5 text-[11px]", s.kind === "approval" ? "bg-amber-soft text-amber" : "bg-paper-sunk text-ink-soft")}>{KIND[s.kind] ?? s.kind}</span>
                {s.detail && <span className="block text-ink-soft">{s.detail}</span>}</span>
            </li>
          ))}
        </ol>
      </section>
      {skill?.instructions && (
        <section>
          <h3 className="mb-2 font-semibold">How the work is done</h3>
          <div className="whitespace-pre-wrap rounded-lg bg-paper p-3 text-[13px]">{skill.instructions}</div>
        </section>
      )}
      {playbook && (
        <section>
          <h3 className="mb-1 font-semibold">Method saved from a good run</h3>
          <p className="mb-2 text-xs text-ink-soft">Saved {playbook.savedAt}. The Assistant repeats this unless something has changed, and says what changed.</p>
          <ol className="list-decimal space-y-1 pl-5">{playbook.steps.map((p, i) => <li key={i}><b>{p.step}:</b> {p.did}</li>)}</ol>
        </section>
      )}
      {!compact && <p className="text-xs text-ink-faint print:hidden">Written from this workflow&apos;s settings. Change the steps on its <Link className="text-brand" href={`/workflows/${id}`}>canvas</Link> and this page follows.</p>}
    </article>
  );
}
