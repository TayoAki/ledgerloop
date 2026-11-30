# Ledger: what the app can and can't do

The single source of truth for what works, what doesn't, and how we know. It lives in the
repo, not in anyone's memory, and every change that adds, removes or breaks something updates it
in the same commit (see `CLAUDE.md`).

**Last updated:** 2026-11-30 · build workflows by chatting; when the Assistant uses its browser.
**Status key:**
- ✅ **Works:** tested and passing. The test that proves it is named.
- 🟡 **Works, not yet proven live:** passes against stand-ins (mock model, stripe-mock, local OpenBot) but hasn't run against the real service.
- ⛔ **Can't do yet.**
- ⚠️ **Known risk or rough edge.**

**Tests** live in `tests/`. The stand-in model is `tests/standins/mock_anthropic.py` (the dev workspace runs a copy from `/tmp`). They need the local setup (Postgres, stripe-mock, OpenBot, the stand-in model): run `/home/claude/up.sh app` in the dev workspace, or see `README.md`.

| Suite | Checks |
|---|---|
| `e2e.py` | 30 |
| `verify.py` | 28 |
| `sweep.py` | 25 workflows (fails if any check, search or page error fails) |
| `assistant.py` | 17 |
| `apps.py` | 9 |
| `runs.py` | 13 |
| `dashboard.py` | 17 |
| `generated.py` | 13 |
| `industry.py` | 19 |
| `firstrun.py` | 31 |
| `docs.py` | 14 |
| `importer.py` | 24 (checker); `--app` adds the install, sign-up and run path |
| `billtest.py` | checkout and billing portal |
| `realmodel.py` | 14, opt-in: needs the local OpenBot on a real model (`openbot-model.sh real`) and spends credit |
| `takeover.py` | 8, opt-in, same as above |
| `chatbuild.py` | 14 |
| `organize_unit.cjs` | mail organizer rules |

The OpenBot package has its own check: `node openbot/tools/validate.js` (loader rules plus 38 guardrail cases).

---

## Where it runs

| | Status | Notes |
|---|---|---|
| LedgerLoop web app on Railway | ✅ | `ledgerloop-web` service, https://ledgerloop-web-production.up.railway.app, deploys on every push to `main`. |
| Postgres on Railway | ✅ | Migrations run on every start (`prisma migrate deploy`). |
| OpenBot on Railway | ✅ | `openbot` service: private network only, no public address, single-user edition. Every request carries the install token. |
| OpenBot reachable from LedgerLoop | ✅ | Over `openbot.railway.internal:3001`, checked live on 2026-11-29. |
| One OpenBot per firm, created automatically (Stage 1) | ⛔ | Only your firm has an OpenBot. Other firms see "not connected". |
| Many firms on one OpenBot (Stage 2, GKE) | ⛔ | Planned. Needs CopilotKit's Enterprise licence and LedgerLoop acting as the sign-in provider OpenBot trusts. |

## Accounts, firms and billing

| | Status | Evidence / notes |
|---|---|---|
| Sign up, creating a firm with a 14-day trial and no card | ✅ | `e2e.py` |
| Sign in by email link | 🟡 | Works locally. Live, links are only written to the server log until `RESEND_API_KEY` is set. |
| Sign in with Google | ⛔ | Coded but not configured: needs `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. |
| Google sign-up keeps the firm name, kind of business and sample choice | 🟡 | `firstrun.py`, up to the hand-off to Google (a test Google client). Never run with a real Google sign-in. |
| Your own firm (`OWNER_EMAIL`) is free with no limits | ✅ | `e2e.py`. Live account: tradingtacos@gmail.com, "Your Firm". |
| Firms can't see each other's data (API returns 404) | ✅ | `e2e.py`, `assistant.py` |
| Team invites, with roles owner / admin / member | ✅ | `e2e.py` |
| Seat and client limits per plan | ✅ | `e2e.py` |
| Records read-only after the trial ends or a plan is cancelled | ✅ | `e2e.py` |
| Plans: Solo $99, Practice $249, Firm $499 | 🟡 | Checkout and portal work against stripe-mock (`billtest.py`), and webhooks are tested with signed events (`e2e.py`). Live needs `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. |
| Editing definitions restricted to owners and admins on the server | ⛔ | ⚠️ The builder is hidden from members, but the server accepts any member's save of the firm's data. |

## Workflow engine: the app is generated from workflows

| | Status | Evidence / notes |
|---|---|---|
| Workflows, categories and kinds of record are per-firm data | ✅ | `industry.py` |
| Template packs: Bookkeeping (25 workflows), Property management (6), Blank | ✅ | `industry.py`. Chosen at sign-up and stored on the firm (`Firm.pack`). |
| Left rail link and page for every category | ✅ | `generated.py`, `industry.py` |
| Tab per workflow, board with a column per step and a card per record | ✅ | `generated.py`, `industry.py` |
| Adding a step on the canvas adds a board column | ✅ | `generated.py` |
| Moving cards by hand; the move is saved | ✅ | `generated.py` |
| Cards move by themselves when the Bot reports | ✅ | `industry.py` (with the stand-in model) |
| Generated overview for any category | ✅ | `industry.py` |
| Hand-built overviews for the six bookkeeping categories | ✅ | `dashboard.py` |
| Review queue filtered by category | ✅ | `generated.py` |
| Client pages list the workflows that apply and the step each is at | ✅ | `generated.py` |
| Firms built before definitions moved into firm data get the bookkeeping pack automatically | ✅ | Code in `switchFirm`. Your live firm takes this path. |
| Builder: new workflow, new category, new kind of record | ✅ | `industry.py` |
| Build a workflow by chatting with the Assistant | ✅ | `chatbuild.py` (stand-in model), and `realmodel.py` on the real model (local OpenBot): it proposes the workflow as a card (category, what it works on, trigger, steps, approval, rule, apps), and nothing exists until an owner or admin presses Add; then it's created exactly as the builder does, with a tab, a board column per step and a skill. Names that don't match are explained on the card (a new category, an app workflows can't use, a kind of record that doesn't exist). ⚠️ The Add button is hidden from members, but like the builder the server would accept a member's save (see Accounts). ⛔ It can't yet change an existing workflow from chat. |
| A new workflow gets a skill written from its description | ✅ | `industry.py`. The skill is editable on the SOP tab, and the workflow can be deleted there. |
| SOPs & docs written by the app from each firm's own workflows, one page per workflow, plus a printable handbook | ✅ | `docs.py`. Trigger, what it works on, steps as edited, approval, rule, apps, the Assistant's instructions (with references) and any saved method. Nothing links out of the app. ⛔ Firms can't upload their own documents (price lists, templates) here yet; they live in a pack's references or a workflow's skill. |
| Records pages: add, change stage, delete | ✅ | `industry.py` |
| Custom record fields beyond text, number, date and email | ⛔ | |
| Numbers declared per category for firm-made categories | ⛔ | They get the standard generated numbers. |
| Product name per pack (for example "Property assistant") | ✅ | `firstrun.py`. Shows in the browser tab, the Assistant panel and the home page heading. Sign-in, pricing and billing pages still say LedgerLoop, which is the platform's name. |
| Getting-started guide on the home page | ✅ | `firstrun.py`. Steps tick themselves off from the firm's data (own workflow built, an app connected, an Assistant run) and the guide can be hidden; hiding is saved per firm. Owners and admins only. |
| A blank start opens the builder with a welcome | ✅ | `firstrun.py` |
| Home page numbers fit the business | ✅ | `firstrun.py`. Bookkeeping keeps its practice numbers; other packs get generic ones (waiting on you, workflows on, records, Assistant runs). |
| Sign-up asks what the business does and picks the closest template | ✅ | `firstrun.py`. Word matching against each pack's keywords (`lib/packs/match.ts`), shown with the words that matched; no match means a blank start; a template picked by hand is never overridden. ⚠️ Word matching, not AI: an unusual description can pick the wrong template, so the choice stays visible and changeable. |
| What the business does is saved on the firm, editable in Settings › Firm | ✅ | `firstrun.py` |
| The Assistant is told what the business does on every run, labelled as information | 🟡 | `industry.py`, against the stand-in model. |
| Import template packs from a zip | ✅ | `importer.py`. `python3 scripts/import-packs.py packs.zip [--check]`: checks every file (ids, categories, stages, steps, the approval step, apps, skill header, referenced files, samples), reports by file, installs only packs that pass, and keeps their source in `packs/<id>/`. Reads only text files and refuses paths outside the zip. |
| An imported pack on sign-up, picked from its keywords, with its pages, sample data and skills | ✅ | `importer.py --app`, with the example pack. The run part is against the stand-in model. |
| Reference files reach the Assistant | ✅ | `importer.py`. Text files (.md, .txt, .csv) are folded into the skill, up to 8,000 characters each and 20,000 per workflow. ⛔ PDFs and Word files aren't read; the report asks for them as .md. |
| Importing from inside the app | ⛔ | It's a command, then a deploy. Packs live in the code, not the database, so a new pack needs a deploy. |
| 20 templates on sign-up: bookkeeping, property and 18 imported (auto repair, catering and events, cleaning, contractor, dental office, ecommerce, fitness studio, home services, insurance agency, landscaping, law firm, marketing agency, mortgage broker, nonprofit, real estate agent, recruiting, salon and spa, tax prep) | ✅ | `importer.py`, `docs.py`. Sources in `packs/<id>/`. 🟡 None has run against a real business's apps or the real model yet. |
| Sign-up picks the right template for typical descriptions | ✅ | 29 of 30 sample descriptions in testing; matching uses word stems, whole keyword phrases count more, and a pick from single words is shown as a close call. ⚠️ Still word matching: a description that uses none of a pack's words gets a blank start. |
| Apps beyond Gmail, QuickBooks, Drive and web research in a pack | ⛔ | The importer refuses others and says so. |
| Import or export a firm's workflows as a template | ⛔ | |

## Bots (OpenBot)

| | Status | Evidence / notes |
|---|---|---|
| Two Bots: Assistant (does every workflow) and Checker (independent review) | ✅ | The local and live OpenBots both list exactly these two. `assistant.py` |
| 27 SOP skills loaded | ✅ | Local OpenBot |
| The six Bots retired from the first version are retired at start-up | ✅ | `openbot/image/retire-bots.sh`, tested on boot (UPDATE 6). **Checked live on 2026-11-29: the live OpenBot lists only the Assistant and the Checker.** LedgerLoop also hides retired ids. |
| Checker on a different AI provider from the Assistant | ⛔ | `tools/provision-firm.js` does this, but it hasn't been run against the live OpenBot. |
| A real AI model answering, through OpenRouter (`claude-sonnet-5-5`) | 🟡 | `realmodel.py` 11/11 on the local OpenBot with the real model: a run finishes in about 21 s with a 4-step report, the card moves, the review item carries the report, a step for an unconnected app is marked blocked, the chat answers in 9 to 18 s and knows the business. The live OpenBot gets the same settings (`ANTHROPIC_BASE_URL=https://openrouter.ai/api`), but no live run has been checked yet. ⚠️ The OpenRouter key has a $50 limit. |
| The chat is told about the business (workflows, what's on, records by stage, items waiting) on every message, labelled as information | 🟡 | `realmodel.py` (local OpenBot, real model). Capped at 3,500 characters. |
| The Assistant uses a connected app before its browser, never presses send/submit/pay in the browser, and asks a person to take over for sign-ins | 🟡 | In its instructions (`openbot/package/agents.yaml`). Checked once on the real model: asked to check Gmail with Gmail not connected, it offered the Connect card instead of opening Gmail in its browser. Not a guardrail: OpenBot doesn't enforce it, so it's ⚠️ only as good as the model following it. Money, filing and passwords are still blocked by the guardrails whatever it does. |
| Watch the Assistant's browser from the panel | 🟡 | `realmodel.py`: it reads a page and the panel shows its screen, refreshed every 2 s while it works. Board cards that are running have a Watch button. |
| Take over the Assistant's browser, click and type, then hand it back (owners and admins) | 🟡 | `takeover.py` 8/8 on the local OpenBot: taking control stops the Assistant driving, a click on the live screen follows a link, hand back returns it, both are audited. When the Assistant asks for a person (for example at a sign-in), the panel says why with a Take over button. ⚠️ The screen is relayed through the web app (about 3 frames a second), not streamed. ⛔ Not yet tried on the live OpenBot, and passwords typed while driving go straight to the page: the app neither sees nor stores them, but it doesn't use OpenBot's private-value field either. |
| Assistant panel: chat, page context, conversation kept across reloads, new conversation | 🟡 | `assistant.py` |
| Approvals in the panel (Allow once / Deny), owners and admins only | 🟡 | The role check is tested (`assistant.py`). The approval card itself has never been shown, because no app is connected, so no Bot has asked for one. |
| Memory across conversations | ⛔ | CopilotKit reports "not entitled" on the current plan. |
| Schedules (routines) applied to the live OpenBot | ⛔ | 10 schedules are written in `firm-config/routines.yaml`, but none are applied. Workflows only run with Run now. |
| Event triggers (start when an email or lead arrives) | ⛔ | |

## Runs and the record of what the Bot did

| | Status | Evidence / notes |
|---|---|---|
| Run now hands a workflow to its Bot with the record, steps and saved method | ✅ | `runs.py`, `industry.py` |
| A firm-made workflow sends its own skill and definition | ✅ | `industry.py` |
| Step-by-step report: what it did, which tools, what needs you | ✅ | `runs.py` |
| Report kept even after leaving the page | ✅ | `runs.py` |
| Finished runs that need approval go to the review queue | ✅ | `runs.py` |
| "Save as the way to do it": later runs follow the saved method | ✅ | `runs.py` |
| The Bot is told which apps aren't connected and marks those steps blocked | ✅ | `dashboard.py` |
| The Bot proposes edits to the skill itself after a good run | ⛔ | Next step from the skills review. |

## Apps (connectors)

| | Status | Evidence / notes |
|---|---|---|
| Composio key set on the live OpenBot | ✅ | Gmail (61 actions) and QuickBooks (119) found in the catalogue. |
| Settings › Connections: turn on, connect, check, disconnect (owners and admins) | ✅ | `apps.py` |
| Each Bot gets only its SOP's actions; nothing that sends, deletes or moves money | ✅ | Assistant: 6 Gmail and 25 QuickBooks actions, none risky. Checker: 11 QuickBooks, read-only. |
| Offering to grant a Bot missing permissions (for example after the merge) | ✅ | `apps.py` |
| A real Gmail or QuickBooks account connected | ⛔ | Needs you to approve at Google and Intuit. |
| Google Drive | ⛔ | Shows "Not set up". It goes through OpenBot's own Drive connector, not Composio. |
| Tools for a firm-made workflow granted automatically | ⛔ | ⚠️ They're listed in its skill but not granted. The workflow uses whatever the Bot already holds. |
| Any other Composio app (about 1,500) | ⛔ | The builder offers only Gmail, QuickBooks, Drive and web research. |
| A separate Composio project per firm | ⛔ | Required before a second firm gets an OpenBot, so their accounts aren't mixed. |
| Live connection status in the bottom bar | ✅ | `apps.py` |

## Guardrails (enforced by OpenBot, whatever a prompt says)

| | Status | Evidence / notes |
|---|---|---|
| 12 rules covering money, passwords, bank numbers, .gov filing, Thumbtack Send, unattended email, mail rules, deletes, commands and secret files | ✅ | `validate.js` (38 cases); OpenBot's own engine accepted all 12 and refused a broken rule. |
| Mode | 🟡 | ⚠️ Still dry-run: violations are logged, not blocked. Switch to `enforce` after a week of real use. |
| A universal core plus rules per template pack | ⛔ | All 12 rules apply to every firm. Some are bookkeeping-specific (Thumbtack, QuickBooks). |

## Things to set before real clients

1. ~~`ANTHROPIC_API_KEY` on the **openbot** service~~ Set to the OpenRouter key on 2026-11-30, with `ANTHROPIC_BASE_URL`. Rotate the key, which was shared in chat.
2. `RESEND_API_KEY` and `EMAIL_FROM` on **ledgerloop-web**, then remove `EMAIL_DEV_LOG`.
3. `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (test mode first).
4. Connect Gmail and QuickBooks in Settings › Connections.
5. Switch the guardrails from dry-run to enforce once real runs look right.
6. Optionally replace the Composio key, which was shared in chat.

## Change log

- **2026-11-30:** Build a workflow by chatting: the Assistant proposes it as a card and Add creates it through the same code as the builder (`lib/workflowDraft.ts`). The chat summary now lists categories and kinds of record with their stages. The Assistant's instructions say when to use its browser. The stand-in model is now kept in the repo.

- **2026-11-30:** The Assistant runs on a real model through OpenRouter. Fixes found on it: a run waits for the report instead of ending on the model's empty tool-call messages; the chat matches its reply by our message id and waits up to about 90 s; the sent question stays on screen; the review item waits for the report to settle. New: the chat gets a summary of the business on every message; the panel shows the Assistant's browser; owners and admins can take it over and hand it back (`ws` is loaded unbundled, because bundling broke its masking). New opt-in suites `realmodel.py` and `takeover.py`.

- **2026-11-30:** Labelled, collapsible left rail (your work vs your business); the canvas test-run log shrinks to a pill when done so it never covers steps; search ranks an exact name first (sweep found only 2 of 25 workflows by name before), one account menu with settings and sign-out, search across everything with "Ask the Assistant", Assistant panel wording per business. One-time account reset on start-up (`scripts/reset-once.mjs`, only when `RESET_ALL_ACCOUNTS_ONCE` is set, once per value, never blocks start-up).

- **2026-11-30:** Fixes found while screenshotting a new home-services business: a review item names the job instead of "Your firm"; the Bot's name is capitalised; the board scrolls to a card when the Assistant reports, and says when there are more columns; the picked template is listed first on sign-up; "By client" and "Waiting on client" only for bookkeeping.

- **2026-11-30:** Mail into records, borrowed from Timmy's projects: find clients in mail, review and keep, new mail files itself, corrections that stick, merge, audit; the client Messages tab now shows real mail, and the Assistant sees a record's mail subjects. New tables `MailThread`, `RecordKey`, `Placement`, `OrganizeScan`, `AuditEvent`.

- **2026-11-30:** Imported 18 industry packs from your zip. The importer now allows field keys with underscores, flags risky wording only when it isn't negated ("Never transfer funds" is the rule working), and checks the lengths the app accepts (skills up to 24,000 characters; trigger, approval and guardrail up to 600, both raised from the old caps). The matcher handles word stems and phrase strength. SOPs & docs now come from each firm's workflows instead of links to private Claude documents.

- **2026-11-30:** Pack importer (`scripts/import-packs.py`), example home-services pack, sign-up list compacted for many templates, and the guide's step format changed to one key per line after the importer caught commas breaking the short style.

- **2026-11-30:** Sign-up asks "What does your business do?", picks the closest template from it, saves it on the firm (new `Firm.about` column) and passes it to the Assistant on every run.

- **2026-11-29:** First run: a getting-started guide on the home page, blank starts open the builder, the product name follows the pack, home numbers fit the business, and Google sign-up keeps the pack. New suite `firstrun.py`.

- **2026-11-29:** The seven Bots are merged into the Assistant and the Checker, and retired Bots are retired at OpenBot start-up. Apps offer to grant missing Bots their permissions. This ledger was started.
- **2026-11-29:** Workflows, categories and kinds of record became per-firm data. Template packs, the builder and generic records were added.
- **2026-11-29:** The app is generated from workflows: category pages, workflow boards, and category filters in the queue.
- **2026-11-29:** The category dashboards were added, and workflows now show their skills and connectors.
- **2026-11-29:** Runs with the Bot, step reports and saved methods were added.
- **2026-11-29:** Gmail and QuickBooks connect through Composio.
- **2026-11-29:** OpenBot runs privately on Railway, and the assistant panel was added.
- **2026-11-29:** Hosted app: sign-up, logins, billing, teams and per-firm data. Moved to Next.js 15 for security fixes.
