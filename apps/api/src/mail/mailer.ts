/** Mail the app sends itself (G0b M2; G2 task 7): through Resend, or an outbox kept in memory. */
export type Mail = { to: string; subject: string; text: string; html: string };
export interface Mailer {
  /** Sends one message; throws if it wasn't accepted. */
  send(mail: Mail): Promise<void>;
}

/** For tests and for local runs without RESEND_API_KEY: keeps what was sent, and says so in the log. */
export class Outbox implements Mailer {
  readonly sent: Mail[] = [];
  constructor(private readonly log = false) {}
  async send(mail: Mail) {
    this.sent.push(mail);
    if (this.log) console.log(`(mail not sent: no RESEND_API_KEY) to ${mail.to}: ${mail.subject}\n${mail.text}`);
  }
}

/** Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendMailer implements Mailer {
  constructor(private readonly apiKey: string, private readonly from: string, private readonly fetcher: typeof fetch = fetch) {}
  async send(mail: Mail) {
    const res = await this.fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: this.from, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
    });
    if (!res.ok) throw new Error(`Resend refused the message (${res.status}): ${await res.text().catch(() => "")}`);
  }
}
