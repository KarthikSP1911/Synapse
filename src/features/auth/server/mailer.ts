/**
 * Outgoing email, used only for "forgot password" links. It sends through Resend's HTTP API when both
 * `RESEND_API_KEY` and `MAIL_FROM` are set (see .env.example); without them `mailConfigured()` is false and the
 * forgot-password screen says reset by email is not available, instead of pretending to send.
 */
const ENDPOINT = "https://api.resend.com/emails";
const TIMEOUT_MS = 10_000;

export const mailConfigured = (): boolean => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function sendMail({ to, subject, text, html }: { to: string; subject: string; text: string; html: string }): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) throw new Error("Email is not configured (RESEND_API_KEY and MAIL_FROM)");
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The email service answered ${response.status}`);
}
