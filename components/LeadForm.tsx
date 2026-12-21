"use client";

import { useId, useState, type FormEvent } from "react";
import type { SavingsBucket } from "@/lib/types";
import { CheckIcon, AlertIcon, SpinnerIcon } from "./Icons";

interface LeadFormProps {
  slug: string;
  bucket: SavingsBucket;
  callRequested?: boolean;
}

type Intent = "report" | "capacity_call" | "price_alert";
type Status = "idle" | "submitting" | "success" | "error";

const SPEND_BANDS = [
  { value: "", label: "Prefer not to say" },
  { value: "under_500", label: "Under $500 / month" },
  { value: "500_5000", label: "$500 – $5,000 / month" },
  { value: "5000_25000", label: "$5,000 – $25,000 / month" },
  { value: "25000_plus", label: "$25,000+ / month" },
  { value: "not_sure", label: "Not sure yet" },
] as const;

const COPY: Record<
  Intent,
  { title: string; body: string; button: string; success: string }
> = {
  report: {
    title: "Email me this report",
    body: "Get a link to your private audit page plus a note when list prices change for the models in this stack. One email per request, no newsletter.",
    button: "Email me the report",
    success:
      "Saved. Check your inbox for the report link — and keep this page open as a backup.",
  },
  capacity_call: {
    title: "Book your capacity review",
    body: "We'll send the report link and a note to schedule 15 minutes with Meterline about committed-use capacity at 20% below list price.",
    button: "Request a capacity review",
    success:
      "Your request is in. Meterline will follow up at the email address you gave to arrange a 15-minute capacity review.",
  },
  price_alert: {
    title: "Tell me when prices drop for my stack",
    body: "One email if list prices change for the models in this audit and your potential savings move. No daily drip, no newsletter.",
    button: "Watch my stack's prices",
    success:
      "You're on the list. We'll only email when list prices for your models change.",
  },
};

export function LeadForm({
  slug,
  bucket,
  callRequested = false,
}: LeadFormProps) {
  const idPrefix = useId();
  const isLow = bucket === "low";
  // null means "follow the default for this bucket / CTA click".
  const [manualIntent, setManualIntent] = useState<Intent | null>(null);
  const intent: Intent =
    manualIntent ??
    (isLow ? "price_alert" : callRequested ? "capacity_call" : "report");
  const setIntent = (next: Intent) => setManualIntent(next);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [emailSent, setEmailSent] = useState(true);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "submitting") return;
    if (!email.trim()) {
      setStatus("error");
      setMessage("Enter an email address so we can send the report.");
      return;
    }
    setStatus("submitting");
    setMessage("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          email: email.trim(),
          company: company.trim() || undefined,
          role: role.trim() || undefined,
          spendBand: spendBand || undefined,
          intent,
          wantsCall: intent === "capacity_call",
          website,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        emailSent?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setStatus("error");
        setMessage(
          data.error ??
            "Couldn't save your details just now. Check your connection and retry.",
        );
        return;
      }
      setEmailSent(data.emailSent !== false);
      setStatus("success");
    } catch {
      setStatus("error");
      setMessage("Couldn't reach the server. Check your connection and retry.");
    }
  }

  const activeCopy = COPY[intent];

  if (status === "success") {
    return (
      <section className="lead-section" id="lead-form" aria-live="polite">
        <div className="lead-success">
          <h3>{intent === "price_alert" ? "You're on the list." : "Saved."}</h3>
          <p>
            {!emailSent
              ? "Your details are saved, but the confirmation email couldn't be sent right now. Keep the public report link above; we'll deliver the email once the provider is back."
              : activeCopy.success}
          </p>
          <p className="lead-success-note">
            Want to change something? Submit again with a different email; we
            keep each request separate.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="lead-section" id="lead-form" aria-labelledby="lead-heading">
      <div className="lead-copy">
        <h3 id="lead-heading">{activeCopy.title}</h3>
        <p>{activeCopy.body}</p>
        <p className="lead-privacy">
          Optional fields help us prioritise capacity reviews; skip them if you
          like. Your email, company, role and spend band are never shown on the
          public report link. Ask us to delete your lead at any time.
        </p>
        {!isLow ? (
          <div style={{ marginTop: 16 }}>
            {intent === "capacity_call" ? (
              <button
                type="button"
                className="btn-text"
                onClick={() => setIntent("report")}
              >
                Just email me the report instead
              </button>
            ) : (
              <button
                type="button"
                className="btn-text"
                onClick={() => setIntent("capacity_call")}
              >
                I&apos;d rather book a 15-minute capacity review
              </button>
            )}
          </div>
        ) : null}
      </div>

      <form className="lead-form" onSubmit={onSubmit} noValidate>
        <div className="lead-fields">
          <label className="field" htmlFor={`${idPrefix}-email`}>
            <span className="field-label-row">
              <span className="field-label">Work email</span>
            </span>
            <input
              id={`${idPrefix}-email`}
              className="field-control"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              maxLength={254}
              required
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className="field half" htmlFor={`${idPrefix}-company`}>
            <span className="field-label-row">
              <span className="field-label">Company (optional)</span>
            </span>
            <input
              id={`${idPrefix}-company`}
              className="field-control"
              type="text"
              name="company"
              autoComplete="organization"
              maxLength={80}
              value={company}
              onChange={(event) => setCompany(event.target.value)}
            />
          </label>

          <label className="field half" htmlFor={`${idPrefix}-role`}>
            <span className="field-label-row">
              <span className="field-label">Role (optional)</span>
            </span>
            <input
              id={`${idPrefix}-role`}
              className="field-control"
              type="text"
              name="role"
              autoComplete="organization-title"
              maxLength={80}
              placeholder="Founder, Staff Engineer…"
              value={role}
              onChange={(event) => setRole(event.target.value)}
            />
          </label>

          <label className="field" htmlFor={`${idPrefix}-spend`}>
            <span className="field-label-row">
              <span className="field-label">Monthly LLM spend band (optional)</span>
            </span>
            <select
              id={`${idPrefix}-spend`}
              className="field-control"
              name="spendBand"
              value={spendBand}
              onChange={(event) => setSpendBand(event.target.value)}
            >
              {SPEND_BANDS.map((band) => (
                <option key={band.value} value={band.value}>
                  {band.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
        <div className="hp-field" aria-hidden="true">
          <label htmlFor={`${idPrefix}-website`}>Website</label>
          <input
            id={`${idPrefix}-website`}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </div>

        {!isLow ? (
          <label className="checkbox-row" htmlFor={`${idPrefix}-want-call`}>
            <input
              id={`${idPrefix}-want-call`}
              type="checkbox"
              name="wantsCall"
              checked={intent === "capacity_call"}
              onChange={(event) =>
                setIntent(event.target.checked ? "capacity_call" : "report")
              }
            />
            <span>
              I&apos;d also like a 15-minute Meterline capacity review (optional)
            </span>
          </label>
        ) : null}

        {status === "error" ? (
          <div className="fallback-alert" role="alert">
            <AlertIcon />
            <span>{message}</span>
          </div>
        ) : null}

        <button
          type="submit"
          className="btn btn-accent"
          disabled={status === "submitting"}
        >
          {status === "submitting" ? (
            <>
              <SpinnerIcon /> Sending…
            </>
          ) : (
            <>
              <CheckIcon /> {activeCopy.button}
            </>
          )}
        </button>
        <p className="lead-form-note">
          No spam. We use your email only to send this report, and a Meterline
          follow-up only if you requested a capacity review.
        </p>
      </form>
    </section>
  );
}
