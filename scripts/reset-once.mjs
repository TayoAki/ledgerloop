// One-time reset of every account, run when the app starts. It runs only when
// RESET_ALL_ACCOUNTS_ONCE is set, and only once for each value of it (the value is remembered),
// so a later restart or deploy with the same value deletes nothing. Clear the setting afterwards.
// It deletes every person, business, membership, saved record, filed mail and audit line, and
// every pending sign-in link. It never touches Stripe, OpenBot or a connected mailbox.
import { PrismaClient } from "@prisma/client";

const token = (process.env.RESET_ALL_ACCOUNTS_ONCE ?? "").trim();
if (!token) process.exit(0);
const db = new PrismaClient();
try {
  await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "_MaintenanceRun" (id text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())`);
  const done = await db.$queryRawUnsafe(`SELECT id FROM "_MaintenanceRun" WHERE id = $1`, `reset:${token}`);
  if (done.length) {
    console.log(`[reset-once] "${token}" already ran; nothing deleted`);
  } else {
    const before = await db.$queryRawUnsafe(`SELECT (SELECT count(*) FROM "User")::int AS users, (SELECT count(*) FROM "Firm")::int AS firms`);
    await db.$transaction([
      db.$executeRawUnsafe(`TRUNCATE "User", "Firm", "VerificationToken", "BillingEvent" CASCADE`),
      db.$executeRawUnsafe(`INSERT INTO "_MaintenanceRun" (id) VALUES ($1)`, `reset:${token}`),
    ]);
    console.log(`[reset-once] deleted ${before[0].users} people and ${before[0].firms} businesses ("${token}")`);
  }
} catch (e) {
  // Never stop the app from starting over this: say so, and leave the data as it was.
  console.error(`[reset-once] failed, nothing deleted: ${e.message?.split("\n").filter(Boolean).pop()}`);
} finally {
  await db.$disconnect();
}
