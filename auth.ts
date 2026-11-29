// Logins: a one-time email link (no passwords) and, when configured, Sign in with Google.
// Sessions are stored in the database, so signing out or removing someone takes effect at once.
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Provider } from "next-auth/providers";
import { db } from "@/lib/server/db";
import { sendMail } from "@/lib/server/mail";

const providers: Provider[] = [
  {
    id: "email",
    type: "email",
    name: "Email",
    from: process.env.EMAIL_FROM ?? "LedgerLoop <login@ledgerloop.app>",
    maxAge: 60 * 30,
    async sendVerificationRequest({ identifier, url }) {
      await sendMail({
        to: identifier,
        subject: "Your LedgerLoop sign-in link",
        text: `Sign in to LedgerLoop:\n\n${url}\n\nThe link works once and expires in 30 minutes. If you didn't ask for it, ignore this email.`,
        html: `<p>Sign in to LedgerLoop:</p><p><a href="${url}" style="display:inline-block;padding:10px 16px;background:#1f6f5c;color:#fff;border-radius:8px;text-decoration:none">Sign in</a></p><p style="color:#666;font-size:13px">The link works once and expires in 30 minutes. If you didn't ask for it, ignore this email.</p>`,
        devLink: url,
      });
    },
  },
];
if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) providers.push(Google({ allowDangerousEmailAccountLinking: true }));

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "database", maxAge: 60 * 60 * 24 * 14 },
  providers,
  pages: { signIn: "/login", verifyRequest: "/login/check", error: "/login" },
  trustHost: true,
  callbacks: {
    session({ session, user }) {
      if (session.user) session.user.id = user.id;
      return session;
    },
  },
  events: {
    // Someone invited by email joins those firms the first time they sign in.
    async signIn({ user }) {
      if (!user.email || !user.id) return;
      const invites = await db.invite.findMany({ where: { email: user.email.toLowerCase(), acceptedAt: null } });
      for (const inv of invites) {
        await db.membership.upsert({
          where: { userId_firmId: { userId: user.id, firmId: inv.firmId } },
          create: { userId: user.id, firmId: inv.firmId, role: inv.role },
          update: {},
        });
        await db.invite.update({ where: { id: inv.id }, data: { acceptedAt: new Date() } });
      }
    },
  },
});
