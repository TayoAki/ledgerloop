// Sends email through Resend when RESEND_API_KEY is set. In development (EMAIL_DEV_LOG=1) the
// sign-in link is printed to the server log instead, so you can sign in without an email service.
export async function sendMail(m: { to: string; subject: string; text: string; html: string; devLink?: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.EMAIL_DEV_LOG === "1") {
      console.log(`[ledgerloop-mail] to=${m.to} subject="${m.subject}"${m.devLink ? ` link=${m.devLink}` : ""}`);
      return;
    }
    throw new Error("Email is not configured: set RESEND_API_KEY (or EMAIL_DEV_LOG=1 in development).");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "LedgerLoop <login@ledgerloop.app>", to: m.to, subject: m.subject, text: m.text, html: m.html }),
  });
  if (!res.ok) throw new Error(`Email failed: ${res.status} ${await res.text()}`);
}
