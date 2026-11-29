import { Zap, Bot, Wrench, UserCheck, ShieldAlert, GitBranch, type LucideIcon } from "lucide-react";
import type { StepKind } from "@/data/workflows";

export const kindMeta: Record<StepKind, { label: string; icon: LucideIcon; bar: string; chip: string; help: string }> = {
  trigger: { label: "Trigger", icon: Zap, bar: "bg-sky", chip: "bg-sky-soft text-sky", help: "Starts the flow: an event, a schedule or a request." },
  agent: { label: "Agent step", icon: Bot, bar: "bg-brand", chip: "bg-brand-soft text-brand-deep", help: "The agent reads, judges and drafts, following the linked SOP." },
  tool: { label: "Tool action", icon: Wrench, bar: "bg-ink-faint", chip: "bg-paper-sunk text-ink-soft", help: "A fixed action in a connected app." },
  approval: { label: "Approval gate", icon: UserCheck, bar: "bg-amber", chip: "bg-amber-soft text-amber", help: "Pauses the flow and puts the item in your review queue." },
  guardrail: { label: "Guardrail", icon: ShieldAlert, bar: "bg-rose", chip: "bg-rose-soft text-rose", help: "A hard rule that blocks or escalates." },
  branch: { label: "Branch / wait", icon: GitBranch, bar: "bg-violet", chip: "bg-violet-soft text-violet", help: "Conditions and timers." },
};
