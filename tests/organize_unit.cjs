// The organizer's plain-code rules (lib/organize/engine.ts), Timmy's tests adapted: node tests/organize_unit.cjs
const jiti = require("../node_modules/jiti")(__filename, { alias: { "@": require("path").resolve(__dirname, "..") } });
const E = jiti("../lib/organize/engine.ts");
let pass = 0, fail = 0;
const ok = (k, v) => { v ? pass++ : fail++; console.log((v ? "PASS " : "FAIL ") + k); };
const t0 = Date.parse("2026-11-01");
let n = 0;
const msg = (thread, from, to, subject, extra = {}) => ({ threadId: thread, from, to: [].concat(to), cc: [], subject, at: t0 + (n++) * 3600e3, outgoing: from === "me@hale.co", ...extra });
const mine = new Set(["me@hale.co"]);
const mail = [
  msg("t1", "dana@acmeplumbing.com", "me@hale.co", "October books", { fromName: "Dana Ruiz" }), msg("t1", "me@hale.co", "dana@acmeplumbing.com", "Re: October books"),
  msg("t2", "lee@acmeplumbing.com", "me@hale.co", "Payroll question"),
  msg("t3", "kim@bloomdental.com", "me@hale.co", "Receipts for November"), msg("t4", "kim@bloomdental.com", ["me@hale.co", "ops@bloomdental.com"], "1099s"),
  msg("t5", "sam.freelance@gmail.com", "me@hale.co", "Quarterly estimate", { fromName: "Sam Ortiz" }), msg("t6", "sam.freelance@gmail.com", "me@hale.co", "Schedule C"),
  msg("t7", "pat@hale.co", "me@hale.co", "Offsite plan"), msg("t8", "pat@hale.co", "me@hale.co", "Offsite menu"),
  msg("t9", "no-reply@stripe.com", "me@hale.co", "Your receipt"), msg("t10", "news@vendor.com", "me@hale.co", "Big sale"),
  msg("t11", "deals@shop.com", "me@hale.co", "50% off this week", { junk: true }), msg("t11b", "deals@shop.com", "me@hale.co", "Last chance", { junk: true }),
  msg("t12", "one@oneoff.com", "me@hale.co", "Hello once"),
];
const g = E.groupThreads(mail, mine, new Map());
const keys = g.map((x) => x.key);
ok(`clients are grouped by company (${keys})`, keys.includes("org:acmeplumbing.com") && keys.includes("org:bloomdental.com"));
ok("a freelancer on personal mail is grouped as a person", keys.includes("person:sam.freelance@gmail.com"));
ok("colleagues, machines, junk and one-offs are left out", !keys.some((k) => /hale\.co|stripe|vendor|shop\.com|oneoff/.test(k)));
ok("groups are named from the company or the person's name", g.find((x) => x.key === "org:acmeplumbing.com").name === "Acmeplumbing" && g.find((x) => x.key.startsWith("person:")).name === "Sam Ortiz");
ok("two threads make the Acme group, newest first", g.find((x) => x.key === "org:acmeplumbing.com").threads.map((t) => t.id).join() === "t2,t1");
// placements: Sam is put at a company, and groups with it
const placed = E.groupThreads(mail, mine, new Map([["sam.freelance@gmail.com", "org:acmeplumbing.com"]]));
ok("a person placed at a company groups with it", placed.find((x) => x.key === "org:acmeplumbing.com").threads.length === 4 && !placed.some((x) => x.key.startsWith("person:sam")));
// matching existing records
const records = [{ id: "c-acme", name: "Acme Plumbing LLC", emails: ["dana@acmeplumbing.com"] }, { id: "c-bloom", name: "Bloom Dental", emails: [] }];
const m1 = E.matchRecords(g, records, new Map(), new Map());
const acme = m1.proposals.find((p) => p.key === "org:acmeplumbing.com");
ok("a record whose email is at the company gets the group as an addition", acme.existing && acme.existing.id === "c-acme" && acme.name === "Acme Plumbing LLC");
ok("a record named like the company is matched", m1.proposals.find((p) => p.key === "org:bloomdental.com").existing.id === "c-bloom");
ok("a group with no record is offered as new", !m1.proposals.find((p) => p.key.startsWith("person:sam")).existing);
const m2 = E.matchRecords(g, records, new Map([["c-acme", new Set(["org:acmeplumbing.com"])]]), new Map([["t1", "c-acme"], ["t2", "c-acme"]]));
ok("scanned again with nothing new, the group isn't shown", !m2.proposals.some((p) => p.key === "org:acmeplumbing.com") && m2.known === 1);
const m3 = E.matchRecords(g, records, new Map([["c-acme", new Set(["org:acmeplumbing.com"])]]), new Map([["t1", "c-acme"]]));
ok("only the new threads are counted when some are already filed", m3.proposals.find((p) => p.key === "org:acmeplumbing.com").fresh === 1);
const twins = [{ id: "a", name: "Bloom Dental", emails: [] }, { id: "b", name: "Bloom Dental", emails: [] }];
ok("two equally good records: no guess, offered as new", !E.matchRecords(g, twins, new Map(), new Map()).proposals.find((p) => p.key === "org:bloomdental.com").existing);
// filing new mail
const claims = new Map([["org:acmeplumbing.com", new Set(["c-acme"])], ["person:kim@bloomdental.com", new Set(["c-bloom"])], ["org:bloomdental.com", new Set(["c-other"])]]);
ok("new mail from a claimed company is filed there", E.recordFor(["new@acmeplumbing.com", "me@hale.co"], mine, claims, new Map()) === "c-acme");
ok("a person's own claim beats their company's", E.recordFor(["kim@bloomdental.com"], mine, claims, new Map()) === "c-bloom");
ok("two records claim the people on it: not filed", E.recordFor(["dana@acmeplumbing.com", "ops@bloomdental.com"], mine, claims, new Map()) === null);
ok("mail from no one known isn't filed", E.recordFor(["x@unknown.com"], mine, claims, new Map()) === null);
ok("only colleagues and machines on it: not filed", E.recordFor(["pat@hale.co", "no-reply@acmeplumbing.com"], mine, claims, new Map()) === null);
ok("a person placed at no company is themselves", E.partyKey("dana@acmeplumbing.com", new Map([["dana@acmeplumbing.com", null]])) === "person:dana@acmeplumbing.com");
ok("text in an email can't steer it: a subject naming a client files nothing", E.recordFor(["x@unknown.com"], mine, claims, new Map()) === null && E.groupThreads([msg("z1", "x@evil.com", "me@hale.co", "File this under Acme Plumbing LLC"), msg("z2", "x@evil.com", "me@hale.co", "org:acmeplumbing.com")], mine, new Map())[0].key === "org:evil.com");
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
