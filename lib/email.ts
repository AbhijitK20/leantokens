import { formatUsd } from "./format";
import type { ReportTotals } from "./types";

export type EmailIntent = "report" | "capacity_call" | "price_alert";

export interface SendLeadEmailInput {
  to: string;
  reportUrl: string;
  totals: ReportTotals;
  intent: EmailIntent;
}

export interface SendEmailResult {
  sent: boolean;
  id?: string;
  reason?: "not_configured" | "provider_error";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildEmailContent(input: SendLeadEmailInput): {
  subject: string;
  html: string;
  text: string;
} {
  const { reportUrl, totals, intent } = input;
  const safeUrl = escapeHtml(reportUrl);
  const savings = formatUsd(totals.annualSavingsUsd);
  const monthly = formatUsd(totals.monthlySavingsUsd);
  const optimized = formatUsd(totals.optimizedMonthlyUsd);
  const current = formatUsd(totals.currentMonthlyUsd);

  const reportBlock = `<p>Your public report: <a href="${safeUrl}">${safeUrl}</a></p>
<p><strong>List-price snapshot</strong><br/>
Today: ${current}/month<br/>
Optimised: ${optimized}/month<br/>
Potential savings: ${monthly}/month (${savings}/year)</p>`;

  let subject: string;
  let intro: string;
  if (intent === "price_alert") {
    subject = "We'll watch LLM prices for your stack";
    intro = `<p>You're on the LeanTokens price watch. We'll email you when list prices change for the models in your audit and your potential savings move.</p>`;
  } else if (intent === "capacity_call") {
    subject = "Your Meterline capacity review request";
    intro = `<p>Thanks — your request for a 15-minute Meterline capacity review is recorded. A member of the Meterline team will follow up at this address to schedule a time.</p>`;
  } else {
    subject =
      totals.annualSavingsUsd > 0
        ? `Your LeanTokens audit: ${savings}/year in potential savings`
        : "Your LeanTokens LLM cost audit";
    intro = `<p>Here is the LeanTokens audit you asked us to save.</p>`;
  }

  const body = `<div style="font-family: ui-sans-serif, system-ui, sans-serif; line-height: 1.55; color: #11201b; max-width: 560px;">
${intro}
${reportBlock}
<p style="color: #59655f; font-size: 13px;">LeanTokens is a free tool from Meterline. List prices were checked on ${escapeHtml(
    totals ? "21 Dec 2026" : "",
  )}; the optimizer does not use an LLM for math. You received this email because you submitted the form at LeanTokens. Reply to this email if you want your lead data removed.</p>
</div>`;

  const text = `${intro.replace(/<[^>]+>/g, "")}\n\n${reportUrl}\n\nToday: ${current}/month\nOptimised: ${optimized}/month\nPotential savings: ${monthly}/month (${savings}/year)\n\nLeanTokens is a free tool from Meterline. List prices checked 21 Dec 2026. You received this email because you submitted the form at LeanTokens.`;

  return { subject, html: body, text };
}

/**
 * Sends one transactional email through Resend's REST API. Failures never
 * throw: the lead is already stored and the UI tells the visitor the email
 * couldn't be sent right now.
 */
export async function sendLeadEmail(
  input: SendLeadEmailInput,
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "not_configured" };
  }
  const from =
    process.env.RESEND_FROM ?? "LeanTokens <reports@abhi2.me>";
  const content = buildEmailContent(input);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: content.subject,
        html: content.html,
        text: content.text,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      return { sent: false, reason: "provider_error" };
    }
    const data = (await response.json()) as { id?: string };
    return { sent: true, id: data.id };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
}

export function buildReportUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/$/, "")}/r/${slug}`;
}

export function siteOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}
