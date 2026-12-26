/**
 * Outgoing email (server-only). Two providers, chosen by environment variables:
 *  - SMTP (e.g. your cPanel mailbox): SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
 *  - Resend (https://resend.com):     RESEND_API_KEY
 * SMTP wins when both are set. With neither, emails are skipped and logged, so
 * orders still go through on a fresh install.
 */

export interface MailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: MailAttachment[];
}

export function mailFrom(): string {
  const from = process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim();
  if (!from) throw new Error("Set EMAIL_FROM to the address emails are sent from");
  return from;
}

export function mailProvider(): "smtp" | "resend" | null {
  if (process.env.SMTP_HOST?.trim()) return "smtp";
  if (process.env.RESEND_API_KEY?.trim()) return "resend";
  return null;
}

async function sendSmtp(message: MailMessage): Promise<void> {
  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  await transport.sendMail({
    from: mailFrom(),
    to: message.to,
    replyTo: message.replyTo,
    subject: message.subject,
    html: message.html,
    text: message.text,
    attachments: message.attachments?.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })),
  });
}

async function sendResend(message: MailMessage): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: mailFrom(),
      to: [message.to],
      reply_to: message.replyTo,
      subject: message.subject,
      html: message.html,
      text: message.text,
      attachments: message.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Resend responded ${response.status}: ${(await response.text()).slice(0, 300)}`);
}

/** Send one email. Throws on failure; callers decide whether that matters. */
export async function sendMail(message: MailMessage): Promise<"sent" | "skipped"> {
  const provider = mailProvider();
  if (!provider) {
    console.info(`[mail] no email provider configured; skipped "${message.subject}" to ${message.to}`);
    return "skipped";
  }
  if (provider === "smtp") await sendSmtp(message);
  else await sendResend(message);
  return "sent";
}

/** Escape text for safe use inside HTML email bodies. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
