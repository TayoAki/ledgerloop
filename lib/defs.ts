"use client";
// The open firm's definitions (categories, record types, workflows). Every screen reads these,
// so a workflow a firm creates appears everywhere a built-in one does.
import { useStore } from "@/lib/store";
import { packFor, type Defs } from "@/lib/packs";
import type { Workflow } from "@/data/workflows";
import { setCustomLookup } from "@/lib/connectors";

const FALLBACK: Defs = packFor("bookkeeping").defs();
export const useDefs = (): Defs => useStore((s) => s.defs) ?? FALLBACK;
export const useWorkflows = (): Workflow[] => useDefs().workflows;
export const useCategories = () => useDefs().categories;
export const useRecordTypes = () => useDefs().recordTypes;
export const useWorkflowDef = (id: string): Workflow | undefined => useDefs().workflows.find((w) => w.id === id);
export const getDefs = (): Defs => useStore.getState().defs ?? FALLBACK;
export const getWorkflowDef = (id: string) => getDefs().workflows.find((w) => w.id === id);

// Let shared helpers that take a workflow id find the firm's own definition.
setCustomLookup((id) => getWorkflowDef(id));

/** What the Assistant is called in this firm's app: the pack's product name when it names one. */
export const assistantNameFor = (product: string) => (/assistant/i.test(product) ? product : product && product !== "LedgerLoop" ? `${product} assistant` : "Assistant");
