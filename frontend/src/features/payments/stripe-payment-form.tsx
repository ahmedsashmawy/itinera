"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { Appearance, Stripe } from "@stripe/stripe-js";
import { Button } from "@/components/ui/button";
import { useTheme, type ResolvedTheme } from "@/lib/theme/theme-context";
import { getStripePromise } from "./stripe-client";

/**
 * Mirrors the light/dark design tokens from `app/globals.css`. Stripe's color
 * variables cannot be `var(...)` references inside its iframe, so every value
 * here is a resolved CSS value; live stylesheet values win when available.
 */
interface ThemeTokens {
  primary: string;
  primaryForeground: string;
  card: string;
  foreground: string;
  mutedForeground: string;
  input: string;
  destructive: string;
  confirmed: string;
  pending: string;
  fontSans: string;
}

const LIGHT_TOKENS: ThemeTokens = {
  primary: "#1e3a8a",
  primaryForeground: "#ffffff",
  card: "#ffffff",
  foreground: "#0f172a",
  mutedForeground: "#475569",
  input: "#64748b",
  destructive: "#b91c1c",
  confirmed: "#166534",
  pending: "#92400e",
  fontSans: "ui-sans-serif, system-ui, sans-serif",
};

const DARK_TOKENS: ThemeTokens = {
  primary: "#60a5fa",
  primaryForeground: "#0f172a",
  card: "#111827",
  foreground: "#f8fafc",
  mutedForeground: "#cbd5e1",
  input: "#64748b",
  destructive: "#f87171",
  confirmed: "#4ade80",
  pending: "#fcd34d",
  fontSans: "ui-sans-serif, system-ui, sans-serif",
};

function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

/** Map Itinera's tokens onto Stripe Elements' appearance variables. */
export function paymentAppearance(resolvedTheme: ResolvedTheme): Appearance {
  const tokens = resolvedTheme === "dark" ? DARK_TOKENS : LIGHT_TOKENS;
  return {
    // Keep a vendor base for variables the design system does not define.
    theme: resolvedTheme === "dark" ? "night" : "stripe",
    labels: "floating",
    variables: {
      colorPrimary: cssVar("--primary", tokens.primary),
      accessibleColorOnColorPrimary: cssVar(
        "--primary-foreground",
        tokens.primaryForeground,
      ),
      colorBackground: cssVar("--card", tokens.card),
      colorText: cssVar("--foreground", tokens.foreground),
      colorTextSecondary: cssVar("--muted-foreground", tokens.mutedForeground),
      colorTextPlaceholder: cssVar("--input", tokens.input),
      colorDanger: cssVar("--destructive", tokens.destructive),
      colorSuccess: cssVar("--status-confirmed", tokens.confirmed),
      colorWarning: cssVar("--status-pending", tokens.pending),
      fontFamily: cssVar("--font-sans", tokens.fontSans),
      // 16px avoids iOS zoom-on-focus; Stripe accepts px for these metrics.
      fontSizeBase: "16px",
      spacingUnit: "4px",
      // Matches --radius-md: calc(var(--radius) - 4px) with --radius: 0.75rem.
      borderRadius: "8px",
    },
  };
}

interface PaymentFormProps {
  bookingType: "flight" | "hotel";
  bookingId: string;
  paymentId: string;
  clientSecret: string;
  onSubmitted: () => void;
  onDeclined: (message: string) => void;
}

export function StripePaymentForm({
  clientSecret,
  ...props
}: PaymentFormProps) {
  const { resolvedTheme } = useTheme();
  const [stripe, setStripe] = useState<Stripe | null>();

  useEffect(() => {
    let active = true;
    getStripePromise().then(
      (client) => {
        if (active) setStripe(client);
      },
      () => {
        if (active) setStripe(null);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const options = useMemo(
    () => ({
      clientSecret,
      appearance: paymentAppearance(resolvedTheme),
    }),
    [clientSecret, resolvedTheme],
  );

  if (stripe === undefined)
    return <p role="status">Loading secure card form…</p>;
  if (stripe === null) {
    return (
      <p role="alert">
        Card payments are unavailable. Reload the page to try again.
      </p>
    );
  }

  return (
    <Elements
      key={clientSecret}
      stripe={stripe}
      options={options}
    >
      <CardForm {...props} />
    </Elements>
  );
}

function CardForm({
  bookingType,
  bookingId,
  paymentId,
  onSubmitted,
  onDeclined,
}: Omit<PaymentFormProps, "clientSecret">) {
  const stripe = useStripe();
  const elements = useElements();
  const confirming = useRef(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stripe || !elements || !ready || outcomeUnknown || confirming.current)
      return;
    confirming.current = true;
    setBusy(true);
    setError("");
    setOutcomeUnknown(false);

    const returnUrl = new URL(
      `/checkout/${bookingType}/${encodeURIComponent(bookingId)}`,
      window.location.origin,
    );
    returnUrl.searchParams.set("paymentId", paymentId);
    const resumeUrl = new URL(window.location.href);
    resumeUrl.searchParams.set("paymentId", paymentId);
    window.history.replaceState(window.history.state, "", resumeUrl);

    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl.toString() },
        redirect: "if_required",
      });
      const intent = result.paymentIntent ?? result.error?.payment_intent;
      if (intent?.status === "succeeded" || intent?.status === "processing") {
        onSubmitted();
      } else if (result.error?.type === "validation_error") {
        resumeUrl.searchParams.delete("paymentId");
        window.history.replaceState(window.history.state, "", resumeUrl);
        setError(
          result.error.message ?? "Check your card details and try again.",
        );
      } else if (
        result.error?.type === "card_error" ||
        intent?.status === "requires_payment_method"
      ) {
        onDeclined(
          result.error?.message ??
            "Payment failed. Try another card while your hold is active.",
        );
      } else {
        setOutcomeUnknown(true);
      }
    } catch {
      // A lost response can follow a successful authorization. Check the existing payment.
      setOutcomeUnknown(true);
    } finally {
      confirming.current = false;
      setBusy(false);
    }
  }

  return (
    <form
      aria-label="Card payment"
      onSubmit={submit}
      className="min-w-0 space-y-4"
    >
      <PaymentElement
        onReady={() => {
          setReady(true);
          setError("");
        }}
        onLoadError={() => {
          setReady(false);
          setError(
            "The secure card form could not load. Reload the page to try again.",
          );
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-status-danger">
          {error}
        </p>
      )}
      {outcomeUnknown ? (
        <>
          <p role="status" className="text-sm">
            We couldn’t confirm the result. Check the payment status before
            trying again.
          </p>
          <Button type="button" variant="outline" onClick={onSubmitted}>
            Check payment status
          </Button>
        </>
      ) : (
        <Button
          type="submit"
          variant="accent"
          size="lg"
          disabled={!ready || !stripe || !elements || busy}
        >
          {busy ? "Confirming payment…" : "Pay now"}
        </Button>
      )}
    </form>
  );
}
