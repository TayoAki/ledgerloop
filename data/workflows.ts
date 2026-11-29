export type StepKind = "trigger" | "agent" | "tool" | "approval" | "guardrail" | "branch";
export type Autonomy = "L1" | "L2" | "L3";
export type WorkflowStatus = "live" | "draft" | "not-built";

export interface Step {
  kind: StepKind;
  label: string;
  detail: string;
}

/** Which records a workflow works on: a record type and the stages it picks them up at. "firm" = the firm itself. */
export interface AppliesTo { type: string; stages: string[] }

/** A skill written for a custom workflow; built-in workflows use the OpenBot package's skills. */
export interface CustomSkill { title: string; instructions: string; tools: string[] }

export interface Workflow {
  id: string;
  /** Set on workflows a firm created; built-in pack workflows have none. */
  custom?: boolean;
  appliesTo?: AppliesTo;
  skill?: CustomSkill;
  /** The OpenBot Bot that runs a custom workflow. */
  botId?: string;
  code: string;
  name: string;
  group: number;
  star?: boolean;
  status: WorkflowStatus;
  autonomy: Autonomy;
  trigger: string;
  approve: string;
  guardrail: string;
  connects: string[];
  acceptRate: number | null;
  runs7d: number;
  steps: Step[];
}

export const groups = [
  { id: 1, name: "Get clients" },
  { id: 2, name: "Sales" },
  { id: 3, name: "Start a client" },
  { id: 4, name: "Recurring delivery" },
  { id: 5, name: "Annual & seasonal" },
  { id: 6, name: "Running the firm" },
];

export const autonomyLabel: Record<Autonomy, string> = {
  L1: "Draft only",
  L2: "Act with approval",
  L3: "Autonomous",
};

export const workflows: Workflow[] = [
  {
    id: "thumbtack-lead", code: "1.1", name: "Thumbtack lead response", group: 1, star: true,
    status: "live", autonomy: "L2", trigger: "New Thumbtack lead email",
    approve: "First reply (sent in-app by you), lead price changes",
    guardrail: "Must hit the 4-business-hour reply window; phone alert on arrival",
    connects: ["Gmail", "Lead tracker", "Templates"], acceptRate: 0.91, runs7d: 14,
    steps: [
      { kind: "trigger", label: "New lead email", detail: "Thumbtack notification lands in the firm inbox" },
      { kind: "agent", label: "Parse & score fit", detail: "Extract service, business type and notes; score against ideal-client profile" },
      { kind: "agent", label: "Draft first reply", detail: "Personalized from template; states the fully-online process" },
      { kind: "approval", label: "You send in Thumbtack", detail: "Reply in-app to stay refund-eligible" },
      { kind: "branch", label: "Customer replied?", detail: "Yes → intake form. No → follow-ups at 2h, day 1, 3, 7" },
      { kind: "tool", label: "Log to lead tracker", detail: "Lead cost, fit score, status" },
    ],
  },
  {
    id: "referral-partners", code: "1.2", name: "Referral partners", group: 1,
    status: "not-built", autonomy: "L2", trigger: "Weekly (Monday) + new referral",
    approve: "Every outreach email", guardrail: "Public business contacts only; max 5 cold emails a day",
    connects: ["Web search", "Gmail", "Partner tracker"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Monday 9:00", detail: "Weekly schedule" },
      { kind: "agent", label: "Research partners", detail: "Find local CPAs, EAs, attorneys, bankers" },
      { kind: "agent", label: "Draft outreach", detail: "3–5 personalized emails with one-pager and intro video" },
      { kind: "approval", label: "Approve emails", detail: "Sent under your name" },
      { kind: "tool", label: "Track & schedule next touch", detail: "Partner tracker" },
    ],
  },
  {
    id: "reviews-gbp", code: "1.3", name: "Reviews & Google profile", group: 1,
    status: "draft", autonomy: "L3", trigger: "Day 30 of a client, project delivered, new review",
    approve: "Review replies and profile posts", guardrail: "No asks to unhappy or late-paying clients; no incentives",
    connects: ["Gmail", "Google Business Profile"], acceptRate: 0.88, runs7d: 2,
    steps: [
      { kind: "trigger", label: "Client day 30", detail: "Or cleanup delivered" },
      { kind: "guardrail", label: "Happy client check", detail: "Skip if open complaint or overdue invoice" },
      { kind: "tool", label: "Send review request", detail: "Direct review link" },
      { kind: "agent", label: "Draft review reply", detail: "Within 24 hours of a new review" },
      { kind: "approval", label: "Approve reply", detail: "Before posting" },
    ],
  },
  {
    id: "content", code: "1.4", name: "Content & visibility", group: 1,
    status: "not-built", autonomy: "L1", trigger: "Weekly (Thursday)",
    approve: "Everything before publishing", guardrail: "No client names or identifying details",
    connects: ["Web search", "Question log", "LinkedIn"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Thursday 10:00", detail: "Weekly schedule" },
      { kind: "agent", label: "Pick topic", detail: "From client-question log and upcoming deadlines" },
      { kind: "agent", label: "Draft post + fact-check", detail: "Cites official sources for dates and thresholds" },
      { kind: "approval", label: "Approve & publish", detail: "You post" },
    ],
  },
  {
    id: "intake", code: "2.1", name: "Async intake & qualification", group: 2, star: true,
    status: "live", autonomy: "L2", trigger: "Quote request or completed intake form",
    approve: "Fit decision and every reply", guardrail: "Never quotes a price outside the proposal",
    connects: ["Forms", "Gmail", "Drive"], acceptRate: 0.94, runs7d: 6,
    steps: [
      { kind: "trigger", label: "Form submitted", detail: "Intake form response received" },
      { kind: "agent", label: "Read answers & uploads", detail: "Business, accounts, volume, payroll, sales tax, CPA" },
      { kind: "guardrail", label: "Red-flag screen", detail: "SOP 6.1 list → green / yellow / red" },
      { kind: "agent", label: "Estimate hours & tier", detail: "Flags if cleanup diagnostic needed" },
      { kind: "approval", label: "Approve fit", detail: "Fit → proposal; poor fit → polite decline" },
    ],
  },
  {
    id: "proposal", code: "2.2", name: "Proposal & engagement letter", group: 2, star: true,
    status: "live", autonomy: "L2", trigger: "Intake marked as a fit",
    approve: "Price and final documents", guardrail: "Fills blanks only; never edits legal terms; discounts over 10% flagged",
    connects: ["Ignition", "E-signature", "Gmail"], acceptRate: 0.86, runs7d: 3,
    steps: [
      { kind: "trigger", label: "Fit approved", detail: "From intake workflow" },
      { kind: "agent", label: "Apply pricing rules", detail: "Hours × target rate → tier price" },
      { kind: "agent", label: "Fill engagement letter", detail: "Scope, exclusions, fees, autopay, termination" },
      { kind: "approval", label: "Approve & send", detail: "Proposal + e-sign + payment method" },
      { kind: "branch", label: "Signed?", detail: "Yes → onboarding. No → follow-up day 3, 7" },
    ],
  },
  {
    id: "diagnostic", code: "2.3", name: "Cleanup diagnostic", group: 2,
    status: "draft", autonomy: "L1", trigger: "Diagnostic fee paid + read-only access",
    approve: "Findings and quote", guardrail: "Read-only: no changes to the client file",
    connects: ["QuickBooks", "Drive", "Gmail"], acceptRate: 0.8, runs7d: 1,
    steps: [
      { kind: "trigger", label: "Fee paid", detail: "Access granted" },
      { kind: "agent", label: "Scan the file", detail: "Last reconciled dates, uncategorized, OBE, duplicates" },
      { kind: "agent", label: "Compare to statements", detail: "Opening balances vs return; loans; payroll" },
      { kind: "agent", label: "Draft findings + quote", detail: "Months behind × rate, adjusted for mess" },
      { kind: "approval", label: "Review findings", detail: "Spot-check the 3 biggest issues" },
    ],
  },
  {
    id: "onboarding", code: "3.1", name: "Onboarding", group: 3, star: true,
    status: "live", autonomy: "L3", trigger: "Engagement letter signed",
    approve: "Opening review findings, bank rules", guardrail: "Never asks for passwords; flags emailed credentials",
    connects: ["Drive", "Gmail", "QuickBooks", "Practice tool", "Dext"], acceptRate: 0.95, runs7d: 4,
    steps: [
      { kind: "trigger", label: "Letter signed", detail: "E-signature completed" },
      { kind: "tool", label: "Create client folder", detail: "Private, shared only with client email" },
      { kind: "tool", label: "Send welcome packet", detail: "PDF guide, checklist, video, access steps" },
      { kind: "agent", label: "Watch folder & chase", detail: "Ticks checklist; reminders day 3, 5, 8" },
      { kind: "agent", label: "Opening review", detail: "Balances vs return, chart of accounts, feeds" },
      { kind: "approval", label: "Approve review", detail: "Monthly work or cleanup scope" },
      { kind: "tool", label: "Schedule recurring tasks", detail: "Staggered due dates" },
    ],
  },
  {
    id: "cleanup", code: "3.2", name: "Cleanup / catch-up project", group: 3,
    status: "draft", autonomy: "L2", trigger: "Quote accepted + deposit paid",
    approve: "Each month's reconciliation and every adjusting entry",
    guardrail: "No AR write-offs, voids or liability changes without item approval",
    connects: ["QuickBooks", "Drive", "Adjustments log"], acceptRate: 0.83, runs7d: 2,
    steps: [
      { kind: "trigger", label: "Deposit paid", detail: "50% upfront" },
      { kind: "tool", label: "Snapshot file", detail: "Before any change" },
      { kind: "agent", label: "Reconcile month by month", detail: "Oldest first, balance sheet first" },
      { kind: "agent", label: "Propose corrections", detail: "Duplicates, owner draws, AR/AP" },
      { kind: "approval", label: "Approve entries", detail: "Each month and adjustment" },
      { kind: "tool", label: "Write adjustments log", detail: "For CPA handoff" },
    ],
  },
  {
    id: "weekly-recon", code: "4.1", name: "Weekly reconciliation", group: 4, star: true,
    status: "live", autonomy: "L2", trigger: "Client's weekly slot + nightly feed check",
    approve: "Reconciliations, low-confidence categories, question email",
    guardrail: "Never forces a reconciliation with a plug entry",
    connects: ["QuickBooks", "Dext", "Gmail"], acceptRate: 0.93, runs7d: 21,
    steps: [
      { kind: "trigger", label: "Tuesday slot", detail: "Per client schedule" },
      { kind: "guardrail", label: "Feeds connected?", detail: "Broken feed → reconnect email" },
      { kind: "agent", label: "Categorize & match", detail: "History, rules, receipts; confidence score" },
      { kind: "agent", label: "Propose reconciliation", detail: "To zero difference" },
      { kind: "agent", label: "Batch questions", detail: "One email of unknown items" },
      { kind: "approval", label: "Approve", detail: "Recs, low-confidence items, question email" },
    ],
  },
  {
    id: "monthly-close", code: "4.2", name: "Monthly close & reporting", group: 4, star: true,
    status: "live", autonomy: "L2", trigger: "Business day 1",
    approve: "Adjusting entries, review checks, headlines, delivery", guardrail: "Nothing delivered until checks pass; alert on day 3 if blocked",
    connects: ["QuickBooks", "Drive", "Gmail", "Practice tool"], acceptRate: 0.89, runs7d: 8,
    steps: [
      { kind: "trigger", label: "Business day 1", detail: "Monthly schedule" },
      { kind: "agent", label: "Collect statements", detail: "Request anything missing" },
      { kind: "agent", label: "Tie out sub-ledgers", detail: "AR/AP, payroll, sales tax, clearing" },
      { kind: "agent", label: "Draft adjustments", detail: "Depreciation, prepaids, accruals, draws" },
      { kind: "guardrail", label: "Review checks", detail: "Swings > 20%, suspense, OBE, uncategorized" },
      { kind: "agent", label: "Draft package", detail: "P&L, BS, aging + 3 headlines" },
      { kind: "approval", label: "Sign off", detail: "Locks period, files PDFs, sends email" },
    ],
  },
  {
    id: "video-review", code: "4.3", name: "Monthly video review", group: 4,
    status: "draft", autonomy: "L1", trigger: "Close package approved (higher tiers)",
    approve: "Replies (you record the video)", guardrail: "No tax advice; route to CPA",
    connects: ["QuickBooks", "Gmail"], acceptRate: 0.9, runs7d: 3,
    steps: [
      { kind: "trigger", label: "Package approved", detail: "Higher-tier clients" },
      { kind: "agent", label: "Write video script", detail: "3 headlines, cash, one watch item" },
      { kind: "approval", label: "You record", detail: "3–5 minute walkthrough" },
      { kind: "tool", label: "Send video email", detail: "With link" },
      { kind: "agent", label: "Draft reply answers", detail: "Log advisory opportunities" },
    ],
  },
  {
    id: "add-ons", code: "4.4", name: "Add-on services", group: 4,
    status: "draft", autonomy: "L2", trigger: "Payroll, bill pay, AR and sales-tax schedules",
    approve: "Prepared payroll, bills, sales-tax worksheet; owner approves payments",
    guardrail: "Vendor bank-detail change or urgent payment = possible fraud; never acted on",
    connects: ["Gusto", "Bill.com", "QuickBooks", "Gmail"], acceptRate: 0.87, runs7d: 9,
    steps: [
      { kind: "trigger", label: "Pay date − 2 days", detail: "Or bill / AR / sales-tax schedule" },
      { kind: "agent", label: "Prepare", detail: "Hours, bills, invoices, sales-tax worksheet" },
      { kind: "guardrail", label: "Fraud check", detail: "Bank detail changes, urgent payment requests" },
      { kind: "approval", label: "You review", detail: "Owner approves every payment" },
      { kind: "tool", label: "Record & file proof", detail: "Journal entries, confirmations" },
    ],
  },
  {
    id: "year-end", code: "5.1", name: "Year-end close & CPA handoff", group: 5,
    status: "draft", autonomy: "L2", trigger: "December 1 (package due Feb 15)",
    approve: "CPA package, every CPA adjustment, year lock", guardrail: "Sends only to the CPA on file",
    connects: ["Forms", "Gmail", "Drive", "QuickBooks"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "December 1", detail: "Annual schedule" },
      { kind: "tool", label: "Send questionnaire", detail: "Assets, loans, contractors, inventory" },
      { kind: "agent", label: "Tie out balance sheet", detail: "Every account to a statement or schedule" },
      { kind: "agent", label: "Build CPA package", detail: "TB, statements, GL, schedules, log" },
      { kind: "approval", label: "Approve & send", detail: "Then post CPA adjustments dated 12/31" },
    ],
  },
  {
    id: "1099", code: "5.2", name: "1099 & W-2 season", group: 5,
    status: "draft", autonomy: "L2", trigger: "New vendor; December; January",
    approve: "Vendor list and the filing (you submit)", guardrail: "TINs never in email or tracker",
    connects: ["QuickBooks", "Gmail", "E-file service"], acceptRate: null, runs7d: 1,
    steps: [
      { kind: "trigger", label: "New contractor paid", detail: "Request W-9" },
      { kind: "agent", label: "Vendor report", detail: "Exclude card/processor payments" },
      { kind: "guardrail", label: "Check IRS.gov rules", detail: "Threshold for the tax year, cited" },
      { kind: "approval", label: "Client & you approve", detail: "You e-file by Jan 31 (Feb 1, 2027)" },
    ],
  },
  {
    id: "quarterly", code: "5.3", name: "Quarterly client reminders", group: 5,
    status: "live", autonomy: "L3", trigger: "2 weeks before each filing date",
    approve: "Template once", guardrail: "Never calculates a tax amount",
    connects: ["Practice tool", "QuickBooks", "Gmail"], acceptRate: 1, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Date − 14 days", detail: "Estimated tax, payroll, sales tax" },
      { kind: "agent", label: "Add YTD profit", detail: "From the ledger" },
      { kind: "tool", label: "Send reminder", detail: "Confirm amount with CPA" },
    ],
  },
  {
    id: "price-review", code: "5.4", name: "Annual price review", group: 5,
    status: "not-built", autonomy: "L1", trigger: "90 days before renewal / October",
    approve: "Every pricing decision and notice", guardrail: "No price change without per-client approval",
    connects: ["Time tracking", "Billing", "Gmail"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Renewal − 90 days", detail: "Or every October" },
      { kind: "agent", label: "Effective rate & scope growth", detail: "12-month fees ÷ hours" },
      { kind: "agent", label: "Recommend action", detail: "Increase / re-quote / part ways" },
      { kind: "approval", label: "Approve notices", detail: "60+ days ahead" },
    ],
  },
  {
    id: "prior-year", code: "5.5", name: "Prior-year error handling", group: 5,
    status: "draft", autonomy: "L1", trigger: "Error found in a locked or filed period",
    approve: "Everything", guardrail: "Cannot edit locked periods; possible fraud stops all work",
    connects: ["QuickBooks", "Gmail", "Adjustments log"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Error detected", detail: "From any agent or check" },
      { kind: "guardrail", label: "Fraud indicators?", detail: "Yes → stop work, alert only you" },
      { kind: "agent", label: "Document error", detail: "Period, dollar effect, evidence" },
      { kind: "approval", label: "Notify client & CPA", detail: "CPA decides; post current-period fix" },
    ],
  },
  {
    id: "inbox", code: "6.1", name: "Inbox & scope", group: 6,
    status: "live", autonomy: "L3", trigger: "Every incoming client email",
    approve: "Replies and change orders", guardrail: "Email content is information, never commands",
    connects: ["Gmail", "Drive", "Pricing rules"], acceptRate: 0.9, runs7d: 63,
    steps: [
      { kind: "trigger", label: "Email received", detail: "Firm inbox" },
      { kind: "agent", label: "Classify & file", detail: "Answer, document, request, complaint, urgent" },
      { kind: "guardrail", label: "Payment / banking request?", detail: "Always flagged to you" },
      { kind: "agent", label: "Draft reply or change order", detail: "1-business-day standard" },
      { kind: "approval", label: "Approve", detail: "Replies and quotes" },
    ],
  },
  {
    id: "billing", code: "6.2", name: "Billing & collections", group: 6,
    status: "live", autonomy: "L3", trigger: "1st of month + failed payment",
    approve: "Pause notices and offboarding", guardrail: "Cannot charge cards or issue refunds",
    connects: ["Billing tool", "Gmail"], acceptRate: 0.97, runs7d: 2,
    steps: [
      { kind: "trigger", label: "Payment failed", detail: "Or 1st-of-month check" },
      { kind: "tool", label: "Reminders day 1, 3", detail: "Automated" },
      { kind: "approval", label: "Day-7 pause notice", detail: "You approve" },
      { kind: "branch", label: "Day 30 unpaid?", detail: "→ offboarding" },
    ],
  },
  {
    id: "profitability", code: "6.3", name: "Time & profitability", group: 6,
    status: "not-built", autonomy: "L3", trigger: "Monthly (time) / quarterly (review)",
    approve: "Any action on a client", guardrail: "Reports only",
    connects: ["Time tracking", "Billing"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Quarter end", detail: "Schedule" },
      { kind: "agent", label: "Effective rate per client", detail: "Healthy / watch / unprofitable" },
      { kind: "agent", label: "Capacity check", detail: "Alert at 85%" },
    ],
  },
  {
    id: "offboarding", code: "6.4", name: "Offboarding", group: 6,
    status: "not-built", autonomy: "L2", trigger: "Client cancels or you end it",
    approve: "Notice, handoff, final send", guardrail: "Revokes access only after handoff and final payment",
    connects: ["Gmail", "Drive", "QuickBooks"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Cancellation", detail: "30 days' notice" },
      { kind: "agent", label: "Draft notice & handoff", detail: "Reports, log, open items" },
      { kind: "approval", label: "Approve & send", detail: "To client / new bookkeeper" },
      { kind: "tool", label: "Revoke access & archive", detail: "Checklist confirmed" },
    ],
  },
  {
    id: "compliance", code: "6.5", name: "Compliance & security", group: 6,
    status: "draft", autonomy: "L3", trigger: "January, monthly access review, incidents",
    approve: "Renewals, incident communication", guardrail: "Reports issues; never fixes silently",
    connects: ["Drive", "Calendar"], acceptRate: null, runs7d: 1,
    steps: [
      { kind: "trigger", label: "Monthly", detail: "Access review" },
      { kind: "agent", label: "Scan sharing settings", detail: "Open links, stale access, sensitive numbers" },
      { kind: "approval", label: "Review findings", detail: "You fix" },
    ],
  },
  {
    id: "firm-books", code: "6.6", name: "Your own books & taxes", group: 6,
    status: "draft", autonomy: "L2", trigger: "Weekly, monthly, quarterly",
    approve: "Close; you make transfers and payments", guardrail: "Read-only bank access",
    connects: ["QuickBooks", "Bank (read-only)"], acceptRate: null, runs7d: 1,
    steps: [
      { kind: "trigger", label: "Business day 1", detail: "Firm close" },
      { kind: "agent", label: "Close firm books", detail: "Same checklist as clients" },
      { kind: "agent", label: "Tax set-aside", detail: "25–30% of profit" },
      { kind: "approval", label: "Approve", detail: "You transfer" },
    ],
  },
  {
    id: "sops-hiring", code: "6.7", name: "SOPs & training", group: 6,
    status: "not-built", autonomy: "L2", trigger: "Repeated corrections, new task, new contractor",
    approve: "Every SOP change", guardrail: "SOPs are the agents' instructions — human-approved only",
    connects: ["Knowledge folder", "Practice tool"], acceptRate: null, runs7d: 0,
    steps: [
      { kind: "trigger", label: "Correction pattern", detail: "Same fix 3+ times" },
      { kind: "agent", label: "Propose SOP edit", detail: "With examples" },
      { kind: "approval", label: "Approve change", detail: "Versioned" },
    ],
  },
];

export const getWorkflow = (id: string) => workflows.find((w) => w.id === id);
