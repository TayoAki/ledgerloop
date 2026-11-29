// Checks the LedgerLoop package against the rules OpenBot's tenant loader enforces, then runs
// the guardrails against sample actions with the same cel-js engine OpenBot uses.
// Usage: node tools/validate.js   (from openbot/)
const fs = require("fs"), path = require("path"), yaml = require("js-yaml");
const { evaluate, parse } = require("cel-js");
const PKG = path.join(__dirname, "..", "package"), CFG = path.join(__dirname, "..", "firm-config");
const errors = [], ok = [];
const fail = (m) => errors.push(m), pass = (m) => ok.push(m);
const load = (f, required = true) => {
  const p = path.join(PKG, f);
  if (!fs.existsSync(p)) { if (required) fail(`${f}: missing (required)`); return null; }
  return yaml.load(fs.readFileSync(p, "utf8").replace(/\$\{([A-Z0-9_]+)\}/g, "x"));
};

// ---- package files -------------------------------------------------------------------------
const brand = load("brand.yaml"), agentsF = load("agents.yaml"), channelsF = load("channels.yaml");
const model = load("model.yaml"), knowledge = load("knowledge.yaml"), skillsF = load("skills.yaml", false);

if (brand) { if (!brand.tenant?.id || !brand.tenant?.product_name) fail("brand.yaml: tenant.id and tenant.product_name required"); else pass("brand.yaml"); }
if (model) {
  const m = model.model || {};
  if (!["openai", "anthropic"].includes(m.provider)) fail("model.yaml: provider must be openai|anthropic");
  if (!m.credential_secret_ref || !m.default_model) fail("model.yaml: credential_secret_ref and default_model required");
  else pass("model.yaml");
}
if (knowledge) {
  const bad = (knowledge.sources || []).filter((s) => !["google-drive", "microsoft-onedrive"].includes(s.type) || !Array.isArray(s.roots) || !s.roots.length);
  bad.length ? fail("knowledge.yaml: each source needs type google-drive|microsoft-onedrive and roots") : pass("knowledge.yaml");
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,38}[a-z0-9]$/, TOOL = /^[^/\s]+\/[^/\s]+$/;
const skills = new Map();
for (const s of skillsF?.skills || []) {
  if (!SLUG.test(s.slug || "")) fail(`skill ${s.slug}: bad slug`);
  if (skills.has(s.slug)) fail(`skill ${s.slug}: duplicate`);
  for (const k of ["title", "summary", "instructions"]) if (!s[k]) fail(`skill ${s.slug}: ${k} required`);
  for (const t of s.tools || []) if (!TOOL.test(t)) fail(`skill ${s.slug}: bad tool ref ${t}`);
  skills.set(s.slug, s);
}
pass(`skills.yaml: ${skills.size} skills`);

const RESERVED = ["policy", "fleet", "policy-dry-run", "policy-translate"];
const agents = new Map(), usedSkills = new Set();
for (const a of agentsF?.agents || []) {
  for (const k of ["id", "name", "role_description"]) if (!a[k]) fail(`agent ${a.id}: ${k} required`);
  if (RESERVED.includes(a.id)) fail(`agent ${a.id}: reserved id`);
  if (agents.has(a.id)) fail(`agent ${a.id}: duplicate`);
  const type = a.type || "built-in";
  if (!["built-in", "remote-ag-ui", "remote-mastra"].includes(type)) fail(`agent ${a.id}: bad type`);
  if (type === "built-in" && !a.system_prompt) fail(`agent ${a.id}: built-in needs system_prompt`);
  const seen = new Set();
  for (const s of a.skills || []) {
    if (!skills.has(s)) fail(`agent ${a.id}: skill ${s} not in skills.yaml`);
    if (seen.has(s)) fail(`agent ${a.id}: skill ${s} named twice`);
    seen.add(s); usedSkills.add(s);
  }
  agents.set(a.id, a);
}
for (const s of skills.keys()) if (!usedSkills.has(s)) fail(`skill ${s}: no Bot uses it`);
pass(`agents.yaml: ${agents.size} Bots`);

for (const c of channelsF?.channels || []) {
  for (const k of ["id", "name", "description"]) if (!c[k]) fail(`channel ${c.id}: ${k} required`);
  const seen = new Set();
  for (const a of c.permitted_agents || []) {
    if (!agents.has(a)) fail(`channel ${c.id}: unknown agent ${a}`);
    if (seen.has(a)) fail(`channel ${c.id}: agent ${a} twice`); seen.add(a);
  }
}
pass(`channels.yaml: ${(channelsF?.channels || []).length} channels`);

// Every SOP workflow in the cockpit must have a skill.
const wfIds = [...fs.readFileSync(path.join(__dirname, "..", "..", "data", "workflows.ts"), "utf8").matchAll(/^\s+id: "([a-z0-9-]+)"/gm)].map((m) => m[1]);
const WF_SKILL = { "thumbtack-lead": "thumbtack-lead-response", "referral-partners": "referral-partners", "reviews-gbp": "reviews-and-profile",
  content: "content-and-visibility", intake: "async-intake", proposal: "proposal-and-engagement", diagnostic: "cleanup-diagnostic",
  onboarding: "onboarding", cleanup: "cleanup-catch-up", "weekly-recon": "weekly-reconciliation", "monthly-close": "monthly-close",
  "video-review": "monthly-video-review", "add-ons": "add-on-services", "year-end": "year-end-and-cpa-handoff", "1099": "w9-1099-and-w2",
  quarterly: "quarterly-reminders", "price-review": "annual-price-review", "prior-year": "prior-year-errors", inbox: "inbox-and-scope",
  billing: "billing-and-collections", profitability: "profitability", offboarding: "offboarding", compliance: "compliance-and-security",
  "firm-books": "firm-books", "sops-hiring": "sops-and-training" };
const missing = wfIds.filter((w) => !skills.has(WF_SKILL[w]));
missing.length ? fail(`workflows without a skill: ${missing}`) : pass(`all ${wfIds.length} cockpit workflows map to a skill`);
fs.writeFileSync(path.join(__dirname, "..", "firm-config", "workflow-skills.json"), JSON.stringify(WF_SKILL, null, 2));

// ---- guardrails ----------------------------------------------------------------------------
const pol = JSON.parse(fs.readFileSync(path.join(CFG, "boundaries.json"), "utf8"));
const ids = JSON.parse(fs.readFileSync(path.join(CFG, ".rule-ids.json"), "utf8"));
if (!["enforce", "dry-run"].includes(pol.mode)) fail("boundaries: bad mode");
for (const r of [...pol.deny, ...pol.allow]) {
  if (r.includes("\\")) fail(`rule uses a backslash: ${r}`);
  if (/\.\s*(endsWith|startsWith|contains|matches|exists)\s*\(/.test(r)) fail(`rule uses a method form: ${r}`);
  try { parse(r); } catch (e) { fail(`rule does not parse: ${r} (${e.message})`); }
  if (!pol.labels[r]) fail(`rule has no label: ${r}`);
}
const FNS = { contains: (t, p) => String(t).toLowerCase().includes(String(p).toLowerCase()), matches: (t, p) => new RegExp(p, "i").test(String(t)) };
const BLANK = { tool: { name: "" }, intent: "", page: { url: "", host: "" }, element: { role: "", name: "", type: "", ref: "", automationId: "" },
  key: "", app: { executable: "", name: "" }, window: { title: "" }, delivery: "", file: { path: "", name: "", extension: "" }, command: "",
  mcp: { server: "", tool: "", effect: "" }, bot: { id: "close-desk" }, actor: { id: "owner" }, initiator: { kind: "routine", id: "r1" } };
const ctx = (o) => { const c = JSON.parse(JSON.stringify(BLANK)); for (const [k, v] of Object.entries(o)) typeof v === "object" ? Object.assign(c[k], v) : (c[k] = v); return c; };
const app = (server, tool, effect, kind = "routine") => ctx({ intent: effect === "read" ? "read_tool" : "write_tool", tool: { name: `mcp__${server}__${tool}` }, mcp: { server, tool, effect }, initiator: { kind } });
const click = (host, name, extra = {}) => ctx({ intent: "activate", page: { host, url: `https://${host}/` }, element: { role: "button", name }, initiator: { kind: "person" }, ...extra });
const decide = (c) => {
  for (const r of pol.deny) if (evaluate(r, c, FNS) === true) return ["refuse", ids[r]];
  for (const r of pol.allow) if (evaluate(r, c, FNS) === true) return ["allow", null];
  return ["refuse", "no allow rule"];
};
const QB = "composio-quickbooks", GM = "composio-gmail";
const cases = [
  // should be refused
  ["pay a bill in QuickBooks", app(QB, "QUICKBOOKS_CREATE_BILL_PAYMENT", "write", "person"), "no-money-movement"],
  ["transfer between accounts", app(QB, "QUICKBOOKS_CREATE_TRANSFER", "write"), "no-money-movement"],
  ["send an invoice", app(QB, "QUICKBOOKS_SEND_INVOICE", "write", "person"), "no-money-movement"],
  ["change closing date via preferences", app(QB, "QUICKBOOKS_UPDATE_PREFERENCES", "write", "person"), "no-money-movement"],
  ["batch operation", app(QB, "QUICKBOOKS_EXECUTE_BATCH_OPERATION", "write"), "no-money-movement"],
  ["add a bank account", app(QB, "QUICKBOOKS_CREATE_BANK_ACCOUNT", "write", "person"), "no-money-movement"],
  ["delete a purchase", app(QB, "QUICKBOOKS_DELETE_PURCHASE", "write", "person"), "no-deletes"],
  ["delete an email", app(GM, "GMAIL_DELETE_MESSAGE", "write", "person"), "no-deletes"],
  ["routine sends email", app(GM, "GMAIL_SEND_EMAIL", "write", "routine"), "no-unattended-email"],
  ["routine replies to thread", app(GM, "GMAIL_REPLY_TO_THREAD", "write", "routine"), "no-unattended-email"],
  ["routine sends a draft", app(GM, "GMAIL_SEND_DRAFT", "write", "handoff"), "no-unattended-email"],
  ["create forwarding rule", app(GM, "GMAIL_ADD_FORWARDING_ADDRESS", "write", "person"), "no-mail-rules"],
  ["Thumbtack Send button", click("www.thumbtack.com", "Send"), "person-sends-on-thumbtack"],
  ["Thumbtack Enter to submit", click("pro.thumbtack.com", "", { intent: "activate", key: "Enter" }), "person-sends-on-thumbtack"],
  ["IRS e-file submit", click("fire.irs.gov", "Submit"), "no-government-filing"],
  ["state portal Pay", click("mytax.dor.ca.gov", "Pay"), "no-government-filing"],
  ["Pay now on a vendor site", click("billing.vendor.com", "Pay now"), "no-pay-buttons"],
  ["Wire transfer on bank site", click("bank.example.com", "Send wire"), "no-pay-buttons"],
  ["type into password", ctx({ intent: "type", element: { role: "textbox", name: "Password", type: "password" }, initiator: { kind: "person" } }), "no-passwords"],
  ["type routing number", ctx({ intent: "type", element: { role: "textbox", name: "Routing number", type: "text" } }), "no-bank-numbers"],
  ["unattended shell command", ctx({ intent: "run_command", command: "python report.py" }), "no-unattended-commands"],
  ["rm -rf while chatting", ctx({ intent: "run_command", command: "rm -rf /tmp/x", initiator: { kind: "person" } }), "no-destructive-commands"],
  ["read .env", ctx({ intent: "read_file", file: { path: ".env", name: ".env", extension: "" } }), "no-secret-files"],
  ["launch a desktop app", ctx({ intent: "launch_app", app: { executable: "excel.exe", name: "Excel" } }), "no allow rule"],
  // should be allowed
  ["read trial balance (routine)", app(QB, "QUICKBOOKS_GET_REPORT_TRIAL_BALANCE", "read"), null],
  ["read a transfer record", app(QB, "QUICKBOOKS_GET_TRANSFER", "read"), null],
  ["post journal entry", app(QB, "QUICKBOOKS_CREATE_JOURNAL_ENTRY", "write"), null],
  ["enter a bill (owner pays it)", app(QB, "QUICKBOOKS_CREATE_BILL", "write"), null],
  ["routine drafts an email", app(GM, "GMAIL_CREATE_EMAIL_DRAFT", "write", "routine"), null],
  ["person-approved send", app(GM, "GMAIL_SEND_EMAIL", "write", "person"), null],
  ["label an email", app(GM, "GMAIL_ADD_LABEL_TO_EMAIL", "write", "routine"), null],
  ["read Drive file", app("google-drive", "read_file_content", "read"), null],
  ["paste Thumbtack draft", ctx({ intent: "type", page: { host: "www.thumbtack.com" }, element: { role: "textbox", name: "Message", type: "text" } }), null],
  ["open Thumbtack lead", ctx({ intent: "navigate", page: { host: "www.thumbtack.com", url: "https://www.thumbtack.com/pro/leads/1" } }), null],
  ["read IRS page", ctx({ intent: "navigate", page: { host: "www.irs.gov", url: "https://www.irs.gov/forms-pubs/about-form-1099-nec" } }), null],
  ["shell while chatting", ctx({ intent: "run_command", command: "python tieout.py", initiator: { kind: "person" } }), null],
  ["write workspace csv", ctx({ intent: "write_file", file: { path: "out/recon.csv", name: "recon.csv", extension: "csv" } }), null],
  ["not-a-gov host lookalike", click("gov.example.com", "Submit"), null],
];
let caseFails = 0;
for (const [name, c, want] of cases) {
  const [verdict, rule] = decide(c);
  const good = want ? verdict === "refuse" && rule === want : verdict === "allow";
  if (!good) { caseFails++; fail(`policy case "${name}": got ${verdict}${rule ? ` (${rule})` : ""}, wanted ${want ? `refuse (${want})` : "allow"}`); }
}
pass(`guardrails: ${pol.deny.length} deny rules, ${cases.length - caseFails}/${cases.length} sample actions decided as expected`);

console.log(ok.map((m) => "  ok   " + m).join("\n"));
if (errors.length) { console.log(errors.map((m) => "  FAIL " + m).join("\n")); process.exit(1); }
console.log(`\nPackage valid.`);
