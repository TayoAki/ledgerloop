export type Stage = "Lead" | "Intake" | "Proposal" | "Onboarding" | "Active" | "Offboarding";

export interface Client {
  id: string;
  name: string;
  owner: string;
  niche: string;
  stage: Stage;
  fee: number;
  tier: "Essentials" | "Growth" | "Advisory" | "—";
  closeStatus: "Closed" | "In progress" | "Blocked" | "Not started" | "—";
  openQuestions: number;
  daysInStage: number;
  effectiveRate: number | null;
  software: "QuickBooks" | "Xero";
  nextDeadline: { label: string; date: string };
  blocker?: string;
  source: "Thumbtack" | "CPA referral" | "Google" | "Network";
}

export const clients: Client[] = [
  { id: "harbor-roofing", name: "Harbor Roofing LLC", owner: "Dana Ruiz", niche: "Contractor", stage: "Active", fee: 650, tier: "Growth", closeStatus: "In progress", openQuestions: 4, daysInStage: 212, effectiveRate: 72, software: "QuickBooks", nextDeadline: { label: "Nov close due", date: "Dec 5" }, source: "Thumbtack" },
  { id: "bloom-dental", name: "Bloom Family Dental", owner: "Dr. Priya Shah", niche: "Dental practice", stage: "Active", fee: 1100, tier: "Advisory", closeStatus: "Closed", openQuestions: 0, daysInStage: 340, effectiveRate: 81, software: "QuickBooks", nextDeadline: { label: "Q4 payroll 941", date: "Jan 31" }, source: "CPA referral" },
  { id: "northside-coffee", name: "Northside Coffee Co.", owner: "Marcus Lee", niche: "Restaurant", stage: "Active", fee: 550, tier: "Growth", closeStatus: "Blocked", openQuestions: 9, daysInStage: 96, effectiveRate: 44, software: "QuickBooks", nextDeadline: { label: "Sales tax (NY)", date: "Dec 20" }, blocker: "Square statements missing", source: "Google" },
  { id: "pine-studio", name: "Pine & Pixel Studio", owner: "Jess Okafor", niche: "Creative agency", stage: "Active", fee: 400, tier: "Essentials", closeStatus: "Not started", openQuestions: 1, daysInStage: 58, effectiveRate: 63, software: "Xero", nextDeadline: { label: "Nov close due", date: "Dec 5" }, source: "Thumbtack" },
  { id: "mesa-rentals", name: "Mesa Rental Holdings", owner: "Tom Castillo", niche: "Real estate", stage: "Onboarding", fee: 500, tier: "Growth", closeStatus: "—", openQuestions: 3, daysInStage: 6, effectiveRate: null, software: "QuickBooks", nextDeadline: { label: "Docs due", date: "Dec 2" }, blocker: "Waiting on loan statements", source: "Network" },
  { id: "lumen-yoga", name: "Lumen Yoga", owner: "Ava Brooks", niche: "Fitness studio", stage: "Proposal", fee: 400, tier: "Essentials", closeStatus: "—", openQuestions: 0, daysInStage: 3, effectiveRate: null, software: "QuickBooks", nextDeadline: { label: "Follow-up", date: "Dec 1" }, source: "Thumbtack" },
  { id: "keystone-hvac", name: "Keystone HVAC", owner: "Ray Patel", niche: "Contractor", stage: "Intake", fee: 0, tier: "—", closeStatus: "—", openQuestions: 0, daysInStage: 1, effectiveRate: null, software: "QuickBooks", nextDeadline: { label: "Fit decision", date: "Nov 30" }, source: "Thumbtack" },
  { id: "verde-landscaping", name: "Verde Landscaping", owner: "Luis Moreno", niche: "Contractor", stage: "Lead", fee: 0, tier: "—", closeStatus: "—", openQuestions: 0, daysInStage: 0, effectiveRate: null, software: "QuickBooks", nextDeadline: { label: "Reply due", date: "Today 1:30 PM" }, source: "Thumbtack" },
  { id: "atlas-legal", name: "Atlas Law Group", owner: "Grace Kim", niche: "Law firm", stage: "Lead", fee: 0, tier: "—", closeStatus: "—", openQuestions: 0, daysInStage: 2, effectiveRate: null, software: "Xero", nextDeadline: { label: "Follow-up day 3", date: "Dec 1" }, source: "CPA referral" },
  { id: "old-mill", name: "Old Mill Bakery", owner: "Sam Fischer", niche: "Restaurant", stage: "Offboarding", fee: 450, tier: "Essentials", closeStatus: "In progress", openQuestions: 0, daysInStage: 12, effectiveRate: 31, software: "QuickBooks", nextDeadline: { label: "Final handoff", date: "Dec 15" }, source: "Google" },
];

export const stages: Stage[] = ["Lead", "Intake", "Proposal", "Onboarding", "Active", "Offboarding"];

export type QueueKind = "Run result" | "Reply" | "Reconciliation" | "Journal entry" | "Proposal" | "Fraud flag" | "Close sign-off" | "Question list" | "Review reply";

export interface QueueItem {
  id: string;
  kind: QueueKind;
  workflowId: string;
  clientId: string;
  title: string;
  summary: string;
  due: string;
  urgency: "now" | "today" | "soon";
  confidence: number;
  draft: string;
  facts: { label: string; value: string }[];
}

export const queue: QueueItem[] = [
  {
    id: "q1", kind: "Reply", workflowId: "thumbtack-lead", clientId: "verde-landscaping",
    title: "First reply to Verde Landscaping", summary: "Contractor, ~6 months behind, QuickBooks. Fit score 82.",
    due: "Reply window ends 1:30 PM", urgency: "now", confidence: 0.92,
    draft: "Hi Luis, thanks for reaching out about catching up your books. I work with contractors on QuickBooks Online with fixed monthly pricing. I work fully online, so there are no meetings to schedule: you answer a short form and get a written quote within 1 business day. Quick question: are the 6 months behind across all accounts, or just the credit cards?",
    facts: [{ label: "Lead cost", value: "$38" }, { label: "Service", value: "Catch-up + monthly" }, { label: "Fit score", value: "82 / 100" }, { label: "Send via", value: "Thumbtack app" }],
  },
  {
    id: "q2", kind: "Fraud flag", workflowId: "add-ons", clientId: "harbor-roofing",
    title: "Vendor bank details change request", summary: "Email from 'ABC Supply' asks to update ACH details before Friday's payment.",
    due: "Before Friday bill run", urgency: "now", confidence: 0.99,
    draft: "Hi Dana, a request came in to change ABC Supply's bank details before Friday's payment. This is a common fraud pattern, so I've paused that payment. Please call ABC Supply at the number on a past invoice (not the one in the email) to confirm before we change anything.",
    facts: [{ label: "Sender domain", value: "abcsupply-billing.co (new)" }, { label: "Payment held", value: "$8,420.00" }, { label: "Action taken", value: "None — flagged only" }],
  },
  {
    id: "q3", kind: "Close sign-off", workflowId: "monthly-close", clientId: "bloom-dental",
    title: "October close package — Bloom Family Dental", summary: "All checks passed. 3 headlines drafted.",
    due: "Due Dec 5 (BD 5)", urgency: "today", confidence: 0.94,
    draft: "Your October books are closed. Headlines: (1) Revenue was $142,300, up 6% from September, driven by hygiene visits. (2) Lab fees rose $3,100 with the new crown volume. (3) Cash on hand is $96,400; the equipment loan payment of $4,200 hits Dec 10.",
    facts: [{ label: "Checks", value: "12 / 12 passed" }, { label: "Adjusting entries", value: "4 drafted" }, { label: "Period lock", value: "On approval" }],
  },
  {
    id: "q4", kind: "Reconciliation", workflowId: "weekly-recon", clientId: "harbor-roofing",
    title: "Chase checking — reconcile to Nov 26", summary: "212 transactions; 9 low-confidence. Difference: $0.00.",
    due: "Today", urgency: "today", confidence: 0.9,
    draft: "Reconciled Chase Business Checking (…4471) through Nov 26 to a $0.00 difference. 203 transactions categorized above 95% confidence; 9 need your review (fuel cards and two Home Depot returns).",
    facts: [{ label: "Statement balance", value: "$48,912.06" }, { label: "Book balance", value: "$48,912.06" }, { label: "Needs review", value: "9 items" }],
  },
  {
    id: "q5", kind: "Question list", workflowId: "weekly-recon", clientId: "northside-coffee",
    title: "Weekly questions — Northside Coffee", summary: "9 unknown transactions; Square statements missing.",
    due: "Today", urgency: "today", confidence: 0.88,
    draft: "Hi Marcus, 9 quick questions this week (a one-line answer for each is perfect), plus one request: could you download October's Square payout statement and drop it in your folder? Without it the November close is on hold.",
    facts: [{ label: "Unknown items", value: "9 ($2,184)" }, { label: "Blocking", value: "November close" }],
  },
  {
    id: "q6", kind: "Proposal", workflowId: "proposal", clientId: "keystone-hvac",
    title: "Proposal — Keystone HVAC", summary: "Growth tier, est. 9 hrs/month. Cleanup diagnostic recommended.",
    due: "Send by tomorrow", urgency: "soon", confidence: 0.86,
    draft: "Growth package at $600/month (est. 9 hrs/month at target rate), plus a $250 diagnostic credited toward cleanup. Engagement letter filled from template v3.",
    facts: [{ label: "Est. hours", value: "9 / month" }, { label: "Monthly fee", value: "$600" }, { label: "Diagnostic", value: "$250" }],
  },
  {
    id: "q7", kind: "Journal entry", workflowId: "monthly-close", clientId: "pine-studio",
    title: "Prepaid software amortization", summary: "Annual Adobe plan $1,440 → $120/month.",
    due: "This week", urgency: "soon", confidence: 0.95,
    draft: "Dr Software expense $120.00 / Cr Prepaid expenses $120.00 — November amortization of annual Adobe subscription (11 of 12).",
    facts: [{ label: "Amount", value: "$120.00" }, { label: "Period", value: "Nov 2026" }],
  },
  {
    id: "q8", kind: "Review reply", workflowId: "reviews-gbp", clientId: "bloom-dental",
    title: "Reply to Google review (5★)", summary: "Dr. Shah left a 5-star review.",
    due: "Within 24 hrs", urgency: "soon", confidence: 0.93,
    draft: "Thank you, Dr. Shah! It's been a pleasure keeping Bloom's books on track this year. Here's to an even smoother 2027.",
    facts: [{ label: "Rating", value: "5★" }, { label: "Posted", value: "Yesterday" }],
  },
];

export interface Run {
  id: string;
  workflowId: string;
  clientId: string;
  started: string;
  outcome: "Approved" | "Edited" | "Rejected" | "Waiting" | "Auto" | "Running" | "Failed";
  note: string;
  /** Set when an OpenBot Bot carried out the run. */
  agent?: { botId: string; botName: string; conversationId: string; messageId: string; status: "running" | "waiting" | "done" | "failed" };
  /** What the Bot reported it did, step by step. */
  report?: { summary: string; steps: { step: string; status: string; did: string; tools?: string[] }[]; followups?: string[] };
}

export const runs: Run[] = [
  { id: "r1", workflowId: "thumbtack-lead", clientId: "verde-landscaping", started: "Today 9:42 AM", outcome: "Waiting", note: "Reply drafted, awaiting send in Thumbtack" },
  { id: "r2", workflowId: "thumbtack-lead", clientId: "atlas-legal", started: "Nov 27 2:10 PM", outcome: "Edited", note: "Shortened opening line" },
  { id: "r3", workflowId: "thumbtack-lead", clientId: "keystone-hvac", started: "Nov 26 8:05 AM", outcome: "Approved", note: "Replied in 38 min → intake sent" },
  { id: "r4", workflowId: "weekly-recon", clientId: "harbor-roofing", started: "Today 7:00 AM", outcome: "Waiting", note: "9 low-confidence items" },
  { id: "r5", workflowId: "weekly-recon", clientId: "bloom-dental", started: "Nov 25 7:00 AM", outcome: "Approved", note: "0 differences" },
  { id: "r6", workflowId: "weekly-recon", clientId: "northside-coffee", started: "Nov 25 7:00 AM", outcome: "Edited", note: "Recategorized 3 Sysco charges" },
  { id: "r7", workflowId: "monthly-close", clientId: "bloom-dental", started: "Nov 30 6:00 AM", outcome: "Waiting", note: "Sign-off pending" },
  { id: "r8", workflowId: "onboarding", clientId: "mesa-rentals", started: "Nov 23 11:15 AM", outcome: "Auto", note: "Folder created, packet sent, reminder #2 sent" },
  { id: "r9", workflowId: "inbox", clientId: "harbor-roofing", started: "Today 8:12 AM", outcome: "Auto", note: "Flagged bank-detail change request" },
  { id: "r10", workflowId: "intake", clientId: "keystone-hvac", started: "Nov 28 4:30 PM", outcome: "Approved", note: "Green fit; cleanup recommended" },
];

export const connections = [
  { name: "Gmail", status: "ok" as const },
  { name: "Google Drive", status: "ok" as const },
  { name: "QuickBooks", status: "ok" as const },
  { name: "Xero", status: "ok" as const },
  { name: "Thumbtack alerts", status: "ok" as const },
  { name: "Dext", status: "warn" as const },
];

export const firmStats = {
  mrr: 3650,
  activeClients: 4,
  capacityPct: 41,
  avgEffectiveRate: 65,
  thumbtackCostPerClient: 214,
};

export const clientById = (id: string) => clients.find((c) => c.id === id);
