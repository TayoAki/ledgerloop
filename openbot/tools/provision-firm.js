// Sets up one firm's OpenBot organization from firm-config/: guardrails, the Checker's second
// model, and the starting schedules. Safe to re-run. The package itself (Bots and skills) is
// shared by every firm and is deployed once with the OpenBot server.
//
//   OPENBOT_URL=https://bots.example.com OPENBOT_API_KEY=... node tools/provision-firm.js \
//     --org org_123 [--tz America/New_York] [--checker-model gpt-5.5 --checker-source openai] [--apply]
//
// Without --apply it prints what it would do and changes nothing.
const fs = require("fs"), path = require("path"), yaml = require("js-yaml");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const APPLY = process.argv.includes("--apply");
const org = arg("org"), tz = arg("tz", "America/New_York");
const checkerModel = arg("checker-model", "gpt-5.5"), checkerSource = arg("checker-source", "openai");
const url = (process.env.OPENBOT_URL || "").replace(/\/$/, ""), key = process.env.OPENBOT_API_KEY;
if (!org) { console.error("--org is required"); process.exit(2); }
if (APPLY && (!url || !key)) { console.error("OPENBOT_URL and OPENBOT_API_KEY are required with --apply"); process.exit(2); }

const CFG = path.join(__dirname, "..", "firm-config");
const boundaries = JSON.parse(fs.readFileSync(path.join(CFG, "boundaries.json"), "utf8"));
const { routines } = yaml.load(fs.readFileSync(path.join(CFG, "routines.yaml"), "utf8"));
const base = `${url}/api/v2/organizations/${encodeURIComponent(org)}`;

async function call(method, p, body) {
  if (!APPLY) { console.log(`  would ${method} ${p}${body ? " " + JSON.stringify(body).slice(0, 110) + "…" : ""}`); return null; }
  const res = await fetch(base + p, { method, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `${org}:${method}:${p}:${JSON.stringify(body ?? "").length}` }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${p} → ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

(async () => {
  console.log(`${APPLY ? "Provisioning" : "Dry run for"} organization ${org}\n`);
  console.log(`1. Guardrails: ${boundaries.deny.length} rules, mode ${boundaries.mode}`);
  await call("PUT", "/boundaries", boundaries);

  console.log(`2. Checker on a different model (${checkerSource}/${checkerModel}) so it doesn't share the worker's blind spots`);
  const bot = await call("GET", "/bots/checker");
  if (bot || !APPLY) await call("PATCH", "/bots/checker", { name: bot?.name ?? "Checker", title: bot?.title ?? "Independent review", roleDescription: bot?.roleDescription ?? "Independent review", visibility: bot?.visibility ?? "public", defaultModel: { model: checkerModel, effort: null, source: checkerSource } });

  console.log(`3. ${routines.length} schedules in ${tz}`);
  const convo = {};
  for (const r of routines) {
    if (!convo[r.bot]) convo[r.bot] = (await call("POST", "/conversations", { botIds: [r.bot] }))?.id ?? `<new conversation with ${r.bot}>`;
    await call("POST", "/routines", { botId: r.bot, conversationId: convo[r.bot], title: r.title, instruction: r.instruction, cron: r.cron, timezone: tz });
  }
  console.log(APPLY ? "\nDone. Switch boundaries to enforce once a week of dry-run logs look right." : "\nNothing changed. Add --apply to do it.");
})().catch((e) => { console.error(e.message); process.exit(1); });
