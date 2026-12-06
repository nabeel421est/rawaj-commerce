import nodemailer from "nodemailer";

let transport: ReturnType<typeof nodemailer.createTransport> | null | undefined;
export async function sendMail(to: string, subject: string, html: string) {
  if (transport === undefined) transport = process.env.SMTP_URL ? nodemailer.createTransport(process.env.SMTP_URL) : null;
  if (!transport) { console.warn(`[mail] SMTP not configured — skipped "${subject}" to ${to.replace(/(.).+@/, "$1***@")}`); return false; }
  await transport.sendMail({ from: process.env.MAIL_FROM || "Rawaj <no-reply@example.com>", to, subject, html: `<div dir="rtl" style="font-family:Tahoma,Arial">${html}</div>` });
  return true;
}
