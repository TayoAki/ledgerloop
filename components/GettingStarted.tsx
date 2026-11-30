"use client";

// The first-run guide on the home page. Each step ticks itself off from the firm's own data,
// so it stays true however the person got there, and it can be hidden once they're set up.
import Link from "next/link";
import { CircleCheck, Circle, X, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useDefs } from "@/lib/defs";
import { useActiveFirm } from "@/lib/firm";
import { useApps } from "@/components/AppsSettings";
import { packFor } from "@/lib/packs";
import { cn } from "@/lib/cn";

export interface GuideStep { id: string; title: string; body: string; href: string; cta: string; done: boolean }

/** The steps, worked out from what the firm has: pure so it can be reasoned about on its own. */
export function guideSteps(input: { pack: string; packName: string; workflows: number; custom: number; categoryId: number; appsConnected: boolean; agentRuns: number }): GuideStep[] {
  const blank = input.pack === "blank";
  return [
    blank
      ? { id: "first", title: "Describe your first workflow", body: "Say what the work is, what starts it and what needs your approval. The app builds its page, its board and the Assistant's instructions from that.", href: "/build", cta: "Build it", done: input.custom > 0 }
      : { id: "look", title: `Look over your ${input.packName} workflows`, body: `Your template has ${input.workflows} workflows, each with its own tab, board and skill. Turn off any you don't use.`, href: `/categories/${input.categoryId}`, cta: "Open them", done: input.custom > 0 || input.agentRuns > 0 },
    ...(blank ? [] : [{ id: "own", title: "Add a workflow of your own", body: "Anything the template doesn't cover: describe it and it gets its own tab.", href: "/build", cta: "Build one", done: input.custom > 0 }]),
    { id: "apps", title: "Connect your apps", body: "Gmail, QuickBooks and the rest connect through a sign-in link. The Assistant only gets the actions its workflows use.", href: "/settings?section=Connections", cta: "Connect", done: input.appsConnected },
    { id: "run", title: "Run a workflow with the Assistant", body: "Open a workflow and press Run. It reports what it did, and anything that needs you lands in your review queue.", href: blank ? "/build" : `/categories/${input.categoryId}`, cta: "Pick one", done: input.agentRuns > 0 },
  ];
}

export default function GettingStarted() {
  const defs = useDefs();
  const dismissed = useStore((s) => s.guide?.dismissed ?? false);
  const hydrated = useStore((s) => s.hydrated);
  const agentRuns = useStore((s) => s.runs.filter((r) => r.agent).length);
  const firm = useActiveFirm();
  const apps = useApps((s) => (s.firmId === firm.id ? s.data?.apps ?? [] : []));
  if (!hydrated || dismissed || firm.role === "member") return null;
  const steps = guideSteps({
    pack: defs.pack, packName: packFor(defs.pack).name, workflows: defs.workflows.length,
    custom: defs.workflows.filter((w) => (w as { custom?: boolean }).custom).length,
    categoryId: defs.categories[0]?.id ?? 1, appsConnected: apps.some((a) => a.connected), agentRuns,
  });
  const left = steps.filter((s) => !s.done).length;
  const next = steps.find((s) => !s.done);
  return (
    <section aria-label="Getting started"><Card className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">Getting started with {defs.product}</div>
          <div className="text-xs text-ink-soft">{left ? `${steps.length - left} of ${steps.length} done` : "All set. You can hide this."}</div>
        </div>
        <button type="button" aria-label="Hide getting started" title="Hide" onClick={() => useStore.getState().dismissGuide()} className="rounded p-1 text-ink-soft hover:bg-paper-sunk"><X size={15} /></button>
      </div>
      <ol className="space-y-2">
        {steps.map((s) => (
          <li key={s.id} className={cn("flex items-start gap-2.5 rounded-lg border p-2.5", s === next ? "border-brand bg-brand-soft/30" : "border-paper-line")}>
            {s.done ? <CircleCheck size={16} className="mt-0.5 shrink-0 text-brand" /> : <Circle size={16} className="mt-0.5 shrink-0 text-ink-faint" />}
            <div className="min-w-0 flex-1">
              <div className={cn("text-sm font-medium", s.done && "text-ink-soft line-through")}>{s.title}</div>
              {!s.done && <div className="text-xs text-ink-soft">{s.body}</div>}
            </div>
            {!s.done && <Link href={s.href} className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand">{s.cta} <ArrowRight size={12} /></Link>}
          </li>
        ))}
      </ol>
    </Card></section>
  );
}
