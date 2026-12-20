import "server-only";

type SendEmailInput = { to: string; subject: string; text: string; html?: string };

export async function sendAlertEmail(input: SendEmailInput): Promise<{ ok: boolean; error?: string }> {
  const to = input.to;
  const subject = input.subject.slice(0, 200);
  const text = input.text.slice(0, 5000);
  const html = input.html;

  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const fromEmail = process.env.BREVO_SENDER_EMAIL?.trim() || process.env.SMTP_FROM?.trim();
  const fromName = process.env.BREVO_SENDER_NAME?.trim() || "TradingView Gratis";

  if (brevoKey && fromEmail) {
    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "accept": "application/json",
          "content-type": "application/json",
          "api-key": brevoKey,
        },
        body: JSON.stringify({
          sender: { name: fromName, email: fromEmail },
          to: [{ email: to }],
          subject,
          textContent: text,
          ...(html ? { htmlContent: html } : {}),
        }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return { ok: false, error: `Brevo ${res.status}: ${body.slice(0, 200)}` };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Error enviando email" };
    }
  }

  // Fallback SMTP via nodemailer if available (optional).
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const secure = String(process.env.SMTP_SECURE || "false") === "true";
  if (host && fromEmail) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const nodemailer = require("nodemailer");
      const transporter = nodemailer.createTransport({
        host,
        port: Number.isFinite(port) ? port : 587,
        secure,
        auth: user && pass ? { user, pass } : undefined,
      });
      await transporter.sendMail({ from: fromEmail, to, subject, text, html });
      return { ok: true };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "SMTP error";
      return { ok: false, error: msg.includes("Cannot find module") ? "SMTP configurado pero falta instalar nodemailer (npm i nodemailer). Recomendado: usar BREVO_API_KEY." : msg };
    }
  }

  return { ok: false, error: "Email no configurado. Completá BREVO_API_KEY y BREVO_SENDER_EMAIL en .env (o SMTP_*)." };
}
