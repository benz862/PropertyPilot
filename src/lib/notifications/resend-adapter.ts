import { env } from "@/lib/env";

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export interface EmailResult {
  success: boolean;
  messageId: string | null;
  error: string | null;
}

// Apply the same official PropertyPilot brand to every outgoing app email.
export function renderBrandedEmail(content: string): string {
  return `<!doctype html><html lang="en"><body style="margin:0;background:#eef2f5;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2f5;font-family:Arial,Helvetica,sans-serif;color:#0b2239;">
      <tr><td align="center" style="padding:24px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #d9e2e9;border-radius:10px;">
          <tr><td align="center" style="padding:24px 18px;border-bottom:3px solid #c9a227;">
            <a href="https://propertypilot.app"><img src="https://propertypilot.app/pp-logo.png" width="120" alt="PropertyPilot" style="display:block;width:120px;height:auto;border:0;margin:0 auto;" /></a>
          </td></tr>
          <tr><td style="padding:28px 24px;font-size:16px;line-height:1.55;color:#0b2239;">${content}</td></tr>
          <tr><td align="center" style="padding:18px 20px;background:#0b2239;color:#ffffff;font-size:13px;line-height:1.6;">
            <strong>PropertyPilot</strong><br />
            <a href="https://propertypilot.app" style="color:#f2c75c;">propertypilot.app</a>&nbsp;|&nbsp;<a href="mailto:hello@propertypilot.app" style="color:#f2c75c;">hello@propertypilot.app</a>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body></html>`;
}

/**
 * Resend email adapter — mock when RESEND_API_KEY is not configured.
 */
export class ResendAdapter {
  isConfigured(): boolean {
    return Boolean(env.resend.apiKey);
  }

  async send(payload: EmailPayload): Promise<EmailResult> {
    if (!this.isConfigured()) {
      return {
        success: true,
        messageId: `mock_${Date.now()}`,
        error: null,
      };
    }

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.resend.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.resend.fromEmail ?? "PropertyPilot <noreply@propertypilot.app>",
          to: payload.to,
          subject: payload.subject,
          html: renderBrandedEmail(payload.html),
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        return { success: false, messageId: null, error: text };
      }

      const data = (await response.json()) as { id?: string };
      return { success: true, messageId: data.id ?? null, error: null };
    } catch (error) {
      return {
        success: false,
        messageId: null,
        error: error instanceof Error ? error.message : "Email send failed",
      };
    }
  }
}

export const resendAdapter = new ResendAdapter();

export async function sendBillingEmail(
  to: string,
  template: "welcome" | "trial_ending" | "payment_success" | "payment_failure" | "cancellation",
): Promise<EmailResult> {
  const subjects: Record<typeof template, string> = {
    welcome: "Welcome to PropertyPilot",
    trial_ending: "Your PropertyPilot trial ends soon",
    payment_success: "Payment received — thank you",
    payment_failure: "Payment failed — action required",
    cancellation: "Subscription cancelled",
  };

  return resendAdapter.send({
    to,
    subject: subjects[template],
    html: `<p>${subjects[template]}</p><p>PropertyPilot Billing</p>`,
  });
}
