import { buyerLeadsWebhookUrl, ordersWebhookUrl } from "./config";

export interface WebhookResult {
  status: "sent" | "failed" | "not_configured";
  detail: string;
}

async function post(url: string | null, payload: Record<string, unknown>): Promise<WebhookResult> {
  if (!url) {
    return {
      status: "not_configured",
      detail:
        "GoHighLevel webhook URL is not configured on the server (env var missing). The record was saved; the order can be re-sent from the admin portal once the URL is set.",
    };
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return { status: "sent", detail: `GoHighLevel accepted the webhook (HTTP ${res.status}).` };
    }
    return { status: "failed", detail: `GoHighLevel webhook returned HTTP ${res.status}.` };
  } catch (err) {
    return {
      status: "failed",
      detail: `GoHighLevel webhook request failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function postOrderToGhl(payload: Record<string, unknown>): Promise<WebhookResult> {
  return post(ordersWebhookUrl(), payload);
}

export function postLeadToGhl(payload: Record<string, unknown>): Promise<WebhookResult> {
  return post(buyerLeadsWebhookUrl(), payload);
}
