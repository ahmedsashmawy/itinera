"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type { Stripe } from "@stripe/stripe-js";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme/theme-context";
import { getStripePromise } from "./stripe-client";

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
      options={{
        clientSecret,
        appearance: { theme: resolvedTheme === "dark" ? "night" : "stripe" },
      }}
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
