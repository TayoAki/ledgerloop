// A second industry, to prove the engine isn't bookkeeping-shaped: a small property manager.
// Its workflows carry their own skills, so they run on the firm's general Bot.
import type { Workflow } from "@/data/workflows";
import type { Pack, GenericRecord } from "./types";

const wf = (w: Omit<Workflow, "status" | "autonomy" | "acceptRate" | "runs7d" | "connects"> & Partial<Workflow>): Workflow =>
  ({ status: "draft", autonomy: "L1", acceptRate: null, runs7d: 0, connects: ["Gmail"], botId: "firm-ops", ...w });

const workflows: Workflow[] = [
  wf({ id: "pm-inquiry", code: "1.1", name: "Answer rental inquiries", group: 1, star: true,
    appliesTo: { type: "applicant", stages: ["Inquiry"] },
    trigger: "New inquiry email", approve: "First reply", guardrail: "No promises on price or availability beyond the listing",
    steps: [
      { kind: "trigger", label: "New inquiry", detail: "Email or listing-site message" },
      { kind: "agent", label: "Read and qualify", detail: "Move-in date, budget, pets, occupants vs the listing" },
      { kind: "agent", label: "Draft reply", detail: "Answer questions, offer two showing times" },
      { kind: "approval", label: "You send", detail: "Review the reply" },
    ],
    skill: { title: "Answer a rental inquiry", tools: ["composio-gmail/GMAIL_FETCH_EMAILS", "composio-gmail/GMAIL_CREATE_EMAIL_DRAFT"],
      instructions: "Read the inquiry and compare it with the unit's listing: rent, move-in date, pet policy, occupancy. Draft a short, friendly reply that answers their questions from the listing only and offers two showing times. Never promise a price, a discount or that a unit is held. Flag anything that sounds like a fair-housing issue to the person instead of answering it." } }),
  wf({ id: "pm-screening", code: "1.2", name: "Screen applications", group: 1,
    appliesTo: { type: "applicant", stages: ["Applied"] },
    trigger: "Application received", approve: "Approve or decline", guardrail: "Same written criteria for every applicant",
    steps: [
      { kind: "trigger", label: "Application received", detail: "Form and documents uploaded" },
      { kind: "agent", label: "Check completeness", detail: "ID, income proof, references" },
      { kind: "agent", label: "Score against criteria", detail: "Income 3x rent, references, history" },
      { kind: "approval", label: "You decide", detail: "Approve or decline with reason" },
    ],
    skill: { title: "Screen a rental application", tools: ["composio-gmail/GMAIL_CREATE_EMAIL_DRAFT"],
      instructions: "Check the application is complete (ID, income proof, references) and request what is missing in one message. Score it only against the firm's written criteria, the same for every applicant, and show your working. Never use or mention protected characteristics. The person makes the decision; you draft the approval or adverse-action notice." } }),
  wf({ id: "pm-rent", code: "2.1", name: "Rent collection", group: 2, star: true,
    appliesTo: { type: "unit", stages: ["Leased", "Notice given"] },
    trigger: "1st of the month", approve: "Late notices", guardrail: "Never charge a card or change payment details",
    steps: [
      { kind: "trigger", label: "1st of the month", detail: "Schedule" },
      { kind: "tool", label: "Check payments", detail: "Match payments received to units" },
      { kind: "agent", label: "Draft reminders", detail: "Friendly on day 3, formal on day 6" },
      { kind: "approval", label: "Late notice", detail: "You approve formal notices" },
    ],
    skill: { title: "Collect rent", tools: ["composio-gmail/GMAIL_CREATE_EMAIL_DRAFT"],
      instructions: "Match payments received to each leased unit. For anything unpaid, draft a friendly reminder on day 3 and a formal late notice on day 6 using the lease's late-fee terms exactly. Never charge a card, change payment details or threaten anything the lease and local law don't allow; when unsure, flag it." } }),
  wf({ id: "pm-maintenance", code: "3.1", name: "Maintenance requests", group: 3, star: true,
    appliesTo: { type: "unit", stages: ["Leased", "Notice given", "Vacant"] },
    trigger: "Tenant reports an issue", approve: "Vendor booking over $500", guardrail: "Emergencies go to the person at once",
    steps: [
      { kind: "trigger", label: "Request in", detail: "Email or form" },
      { kind: "guardrail", label: "Emergency check", detail: "Gas, flood, no heat, no power: alert now" },
      { kind: "agent", label: "Triage", detail: "Urgency, likely trade, photos needed" },
      { kind: "agent", label: "Draft vendor request", detail: "From the preferred vendor list" },
      { kind: "approval", label: "Approve booking", detail: "Over $500 or after hours" },
      { kind: "agent", label: "Close the loop", detail: "Confirm with tenant, log cost" },
    ],
    skill: { title: "Handle a maintenance request", tools: ["composio-gmail/GMAIL_FETCH_EMAILS", "composio-gmail/GMAIL_CREATE_EMAIL_DRAFT"],
      instructions: "Treat gas smells, flooding, no heat in winter, no power or anything unsafe as an emergency: alert the person immediately and tell the tenant what to do now. Otherwise triage urgency and trade, ask for photos if useful, and draft a request to the preferred vendor for that trade. Anything over $500 or after hours waits for approval. When done, confirm with the tenant and log the cost." } }),
  wf({ id: "pm-turnover", code: "3.2", name: "Unit turnover", group: 3,
    appliesTo: { type: "unit", stages: ["Notice given", "Vacant"] },
    trigger: "Notice to vacate", approve: "Deposit deductions", guardrail: "Deposit rules follow local law and the lease",
    steps: [
      { kind: "trigger", label: "Notice received", detail: "Tenant gives notice" },
      { kind: "agent", label: "Move-out checklist", detail: "Inspection date, keys, forwarding address" },
      { kind: "agent", label: "Make-ready plan", detail: "Clean, paint, repairs from inspection" },
      { kind: "approval", label: "Deposit statement", detail: "You approve deductions" },
      { kind: "agent", label: "Relist", detail: "Draft listing with photos" },
    ],
    skill: { title: "Turn over a unit", tools: ["composio-gmail/GMAIL_CREATE_EMAIL_DRAFT"],
      instructions: "When notice arrives, confirm the move-out date and inspection appointment in writing and ask for a forwarding address. After inspection, list make-ready work and draft the itemised deposit statement within the local deadline, deducting only what the lease and law allow; the person approves it. Then draft the new listing." } }),
  wf({ id: "pm-owner-report", code: "4.1", name: "Monthly owner statements", group: 4,
    appliesTo: { type: "firm", stages: [] },
    trigger: "5th of the month", approve: "Statements before they go out", guardrail: "Numbers tie to the rent ledger",
    steps: [
      { kind: "trigger", label: "5th of the month", detail: "Schedule" },
      { kind: "agent", label: "Gather the month", detail: "Rent in, expenses, management fee" },
      { kind: "agent", label: "Draft statements", detail: "One per owner with three headlines" },
      { kind: "approval", label: "You approve", detail: "Before sending" },
    ],
    skill: { title: "Prepare owner statements", tools: [],
      instructions: "For each owner, total the month's rent received, expenses paid and the management fee, and draft a one-page statement with three plain-English headlines (occupancy, anything unusual, what's coming). Every figure must tie to the rent ledger; list anything that doesn't instead of guessing." } }),
];

export const property: Pack = {
  id: "property",
  name: "Property management",
  blurb: "Rental inquiries, screening, rent, maintenance, turnovers and owner statements, on units and applicants.",
  defs: () => ({
    pack: "property",
    product: "Property assistant",
    categories: [{ id: 1, name: "Leasing" }, { id: 2, name: "Rent" }, { id: 3, name: "Maintenance" }, { id: 4, name: "Owners" }],
    recordTypes: [
      { id: "unit", name: "Unit", plural: "Units", stages: ["Vacant", "Listed", "Leased", "Notice given"], fields: [{ key: "address", label: "Address", type: "text" }, { key: "rent", label: "Rent", type: "number" }, { key: "tenant", label: "Tenant", type: "text" }] },
      { id: "applicant", name: "Applicant", plural: "Applicants", stages: ["Inquiry", "Showing", "Applied", "Approved", "Signed"], fields: [{ key: "email", label: "Email", type: "email" }, { key: "unit", label: "Unit wanted", type: "text" }, { key: "moveIn", label: "Move-in", type: "date" }] },
    ],
    workflows: workflows.map((w) => ({ ...w })),
  }),
  sampleRecords: () => {
    const at = "Nov 29";
    const r = (id: string, typeId: string, name: string, stage: string, fields: Record<string, string>): GenericRecord => ({ id, typeId, name, stage, fields, createdAt: at });
    return [
      r("u-101", "unit", "12 Elm St · Apt 1", "Leased", { address: "12 Elm St, Apt 1", rent: "1850", tenant: "M. Alvarez" }),
      r("u-102", "unit", "12 Elm St · Apt 2", "Notice given", { address: "12 Elm St, Apt 2", rent: "1795", tenant: "K. Osei" }),
      r("u-201", "unit", "48 Birch Ave", "Vacant", { address: "48 Birch Ave", rent: "2400" }),
      r("u-305", "unit", "7 Harbor Ct · Unit 5", "Leased", { address: "7 Harbor Ct, Unit 5", rent: "2100", tenant: "J. Park" }),
      r("a-1", "applicant", "Dana Whitfield", "Inquiry", { email: "dana@example.com", unit: "48 Birch Ave", moveIn: "Jan 1" }),
      r("a-2", "applicant", "Sam Okafor", "Applied", { email: "sam@example.com", unit: "48 Birch Ave", moveIn: "Dec 15" }),
      r("a-3", "applicant", "Riley Chen", "Showing", { email: "riley@example.com", unit: "12 Elm St · Apt 2", moveIn: "Feb 1" }),
    ];
  },
};
