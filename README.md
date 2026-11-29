# LedgerLoop — front end

> **What works and what doesn't:** see [LEDGER.md](LEDGER.md), kept current with every change.

Command center for an async, agent-assisted bookkeeping practice. Front end only: sample data lives in `data/`, and everything you do in the app (approvals, pipeline moves, canvas edits, rules) is saved in your browser's localStorage via `lib/store.ts`. Reset it under Settings → Demo data.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

## Layout

Left rail (sections) · sidebar (lists) · tabs · main content · right panel (details/inspector) · bottom bar (agents, connections).

## Screens

- `/` Review queue: approve, edit or reject agent drafts
- `/workflows` Workflow map, build plan, autonomy table
- `/workflows/[id]` Flow canvas (React Flow) with node inspector, runs, SOP, settings
- `/clients` Pipeline board and profitability
- `/clients/[id]` Client overview, monthly close, documents, messages
- `/alerts`, `/docs`, `/settings`

## Where to plug in a backend later

- `data/workflows.ts`: workflow definitions (steps → canvas nodes)
- `data/firm.ts`: clients, review queue, runs, connections

## What works

- Review queue: approve, edit, reject; bulk approve (select, or all at 90%+ confidence; fraud flags and Thumbtack replies are excluded); "Waiting on client" lane
- Thumbtack replies: copy reply → paste in Thumbtack → mark as sent (moves the lead to Intake)
- Journal entries: "Approve + make standing rule" (manage under Settings → Standing rules)
- Staggered close dates per client (BD 5/7/10) with auto-stagger in Settings → Close schedule
- Canvas: edit steps in the side panel, add after the selected step, delete, drag (positions saved), connect, test run (simulated, pauses at approval gates), run now for a client
- Clients: new lead / new client, drag cards between stages (or use the arrows), tickable monthly close checklist
- Search: rail icon or Ctrl/⌘+K

## State

`lib/store.ts` (zustand + persist) is the single source of truth. When you add a backend, replace its actions with API calls; the screens won't need to change.

## Hosted version (sign-up, logins, billing)

LedgerLoop now runs as a hosted app. Each firm has its own records, team and plan.

- **Sign-up and sign-in:**
  - People create a firm at `/signup` and get a 14-day trial with no card.
  - They sign in with a one-time email link, or with Google once it's configured.
  - Sessions are stored in the database, so removing someone signs them out at once.
- **Your own firm:**
  - The first firm created by `OWNER_EMAIL` is on the Owner plan: free, with no limits.
  - Any other firm you create is a normal paid firm.
- **Plans:**

  | Plan | Price | Active clients | People |
  |---|---|---|---|
  | Solo | $99/mo | up to 25 | 1 |
  | Practice | $249/mo | up to 75 | 3 |
  | Firm | $499/mo | unlimited | 10 |

  - Leads and clients being offboarded don't count toward the client limit.
  - The firm's owner chooses a plan in **Billing** through Stripe Checkout, and manages the card, invoices and cancellation in Stripe's portal. Switching plans is prorated.
- **Stripe setup:** the three prices are created in your Stripe account the first time someone opens checkout. They're found again by lookup key, so this is safe to repeat.
- **Webhook:**
  - Point a Stripe webhook at `/api/stripe/webhook`.
  - Send these events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.payment_failed`.
- **When a trial ends or a plan lapses:**
  - Records stay readable, but changes are refused until a plan is chosen.
  - A firm over its client limit can't add more, but a firm that downgrades keeps the clients it has.
- **Team:**
  - Settings › Team invites people by email, up to the plan's number of people.
  - Roles are owner (billing), admin (settings and invites) and member (the work).
- **Isolation:**
  - Every API route checks that the signed-in person belongs to that firm.
  - A firm id belonging to someone else returns "not found".

See `.env.example` for configuration.

To run locally:

```bash
docker run -d -e POSTGRES_PASSWORD=pg -e POSTGRES_DB=ledgerloop -p 5432:5432 postgres:16-alpine
cp .env.example .env    # set DATABASE_URL, AUTH_SECRET, EMAIL_DEV_LOG=1
npm install && npx prisma migrate dev && npm run build && npm start
```

Tests are in `tests/`:

- `e2e.py`: sign-up, isolation, trial end, plan limits, invites and webhooks.
- `verify.py` and `sweep.py`: the cockpit and all 25 workflows.
- `billtest.py`: checkout and the billing portal, run against stripe-mock.

All of them need the server log at `/tmp/s.log`, which is where they read sign-in links from when `EMAIL_DEV_LOG=1`.
