// The bookkeeping pack: today's 25 workflows, run on clients through the bookkeeping stages.
import { groups, workflows, type Workflow } from "@/data/workflows";
import { stages } from "@/data/firm";
import type { Pack } from "./types";

const FIRM_LEVEL = ["referral-partners", "content", "profitability", "compliance", "firm-books", "sops-hiring"];
function legacyStages(wf: Pick<Workflow, "id" | "group">): string[] {
  return wf.id === "onboarding" ? ["Onboarding", "Proposal"]
    : wf.id === "offboarding" ? ["Offboarding", "Active"]
    : wf.id === "reviews-gbp" ? ["Active"]
    : wf.id === "cleanup" || wf.id === "diagnostic" ? ["Onboarding", "Proposal", "Active"]
    : wf.group === 1 ? ["Lead"]
    : wf.group === 2 ? ["Intake", "Proposal", "Lead"]
    : ["Active", "Offboarding"];
}

export const bookkeeping: Pack = {
  id: "bookkeeping",
  name: "Bookkeeping practice",
  blurb: "25 workflows from Thumbtack leads to month-end closes and 1099s, run by an Assistant trained on 27 bookkeeping SOPs and checked by an independent Checker.",
  defs: () => ({
    pack: "bookkeeping",
    product: "LedgerLoop",
    categories: groups.map((g) => ({ ...g })),
    recordTypes: [{ id: "client", name: "Client", plural: "Clients", stages: [...stages], fields: [] }],
    workflows: workflows.map((w) => ({ ...w, appliesTo: FIRM_LEVEL.includes(w.id) ? { type: "firm", stages: [] } : { type: "client", stages: legacyStages(w) } })),
  }),
};
