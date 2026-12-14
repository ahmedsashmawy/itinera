import type { ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StripePaymentForm } from "../stripe-payment-form";

const stripe = vi.hoisted(() => ({ confirmPayment: vi.fn() }));
const elements = vi.hoisted(() => ({}));
const captured = vi.hoisted(() => ({
  appearance: undefined as Record<string, unknown> | undefined,
}));
const theme = vi.hoisted(() => ({
  resolvedTheme: "light" as "light" | "dark",
}));
vi.mock("../stripe-client", () => ({
  getStripePromise: () => Promise.resolve(stripe),
}));
vi.mock("@/lib/theme/theme-context", () => ({
  useTheme: () => ({ resolvedTheme: theme.resolvedTheme, mode: theme.resolvedTheme, setMode: vi.fn() }),
}));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({
    children,
    options,
  }: {
    children: ReactNode;
    options?: { appearance?: Record<string, unknown> };
  }) => {
    captured.appearance = options?.appearance;
    return children;
  },
  PaymentElement: ({ onReady }: { onReady: () => void }) => (
    <button onClick={onReady} type="button">
      Mount test card field
    </button>
  ),
  useStripe: () => stripe,
  useElements: () => elements,
}));

const callbacks = { onSubmitted: vi.fn(), onDeclined: vi.fn() };

async function submit() {
  render(
    <StripePaymentForm
      bookingType="flight"
      bookingId="booking-1"
      paymentId="payment-1"
      clientSecret="placeholder"
      {...callbacks}
    />,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Mount test card field" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Pay now" }));
}

describe("Stripe confirmation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    captured.appearance = undefined;
    theme.resolvedTheme = "light";
    window.history.replaceState(null, "", "/checkout/flight/booking-1");
  });
  afterEach(cleanup);

  it.each(["succeeded", "processing"])(
    "waits for backend verification after %s",
    async (status) => {
      stripe.confirmPayment.mockResolvedValue({ paymentIntent: { status } });
      await submit();
      await waitFor(() => expect(callbacks.onSubmitted).toHaveBeenCalledOnce());
      expect(callbacks.onDeclined).not.toHaveBeenCalled();
      const returnUrl = new URL(
        "/checkout/flight/booking-1?paymentId=payment-1",
        window.location.origin,
      );
      expect(stripe.confirmPayment).toHaveBeenCalledWith({
        elements,
        confirmParams: { return_url: returnUrl.toString() },
        redirect: "if_required",
      });
      expect(window.location.search).toBe("?paymentId=payment-1");
    },
  );

  it("hands a declined card back to the retry flow", async () => {
    stripe.confirmPayment.mockResolvedValue({
      error: { type: "card_error", message: "Your card was declined." },
    });
    await submit();
    await waitFor(() =>
      expect(callbacks.onDeclined).toHaveBeenCalledWith(
        "Your card was declined.",
      ),
    );
    expect(callbacks.onSubmitted).not.toHaveBeenCalled();
  });

  it("keeps incomplete input editable without starting server polling", async () => {
    stripe.confirmPayment.mockResolvedValue({
      error: { type: "validation_error", message: "Incomplete card details." },
    });
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incomplete card details.",
    );
    expect(screen.getByRole("button", { name: "Pay now" })).toBeEnabled();
    expect(callbacks.onDeclined).not.toHaveBeenCalled();
    expect(window.location.search).toBe("");
  });

  it("checks the original payment when confirmation loses its response", async () => {
    stripe.confirmPayment.mockRejectedValue(new Error("network unavailable"));
    await submit();
    fireEvent.click(
      await screen.findByRole("button", { name: "Check payment status" }),
    );
    expect(callbacks.onSubmitted).toHaveBeenCalledOnce();
    expect(callbacks.onDeclined).not.toHaveBeenCalled();
    expect(stripe.confirmPayment).toHaveBeenCalledOnce();
  });

  it("maps the light design tokens into the Stripe appearance", async () => {
    render(
      <StripePaymentForm
        bookingType="flight"
        bookingId="booking-1"
        paymentId="payment-1"
        clientSecret="placeholder"
        {...callbacks}
      />,
    );
    await screen.findByRole("button", { name: "Pay now" });
    expect(captured.appearance).toEqual(
      expect.objectContaining({ theme: "stripe", labels: "floating" }),
    );
    expect(captured.appearance?.variables).toEqual(
      expect.objectContaining({
        colorPrimary: "#1e3a8a",
        accessibleColorOnColorPrimary: "#ffffff",
        colorBackground: "#ffffff",
        colorText: "#0f172a",
        colorTextSecondary: "#475569",
        colorDanger: "#b91c1c",
        colorSuccess: "#166534",
        colorWarning: "#92400e",
        fontSizeBase: "16px",
        spacingUnit: "4px",
        borderRadius: "8px",
      }),
    );
    expect(captured.appearance?.variables).toHaveProperty(
      "fontFamily",
      expect.stringContaining("system-ui"),
    );
  });

  it("maps the dark design tokens into the Stripe appearance", async () => {
    theme.resolvedTheme = "dark";
    render(
      <StripePaymentForm
        bookingType="hotel"
        bookingId="booking-2"
        paymentId="payment-2"
        clientSecret="placeholder-dark"
        {...callbacks}
      />,
    );
    await screen.findByRole("button", { name: "Pay now" });
    expect(captured.appearance).toEqual(
      expect.objectContaining({ theme: "night", labels: "floating" }),
    );
    expect(captured.appearance?.variables).toEqual(
      expect.objectContaining({
        colorPrimary: "#60a5fa",
        accessibleColorOnColorPrimary: "#0f172a",
        colorBackground: "#111827",
        colorText: "#f8fafc",
        colorDanger: "#f87171",
        colorSuccess: "#4ade80",
        colorWarning: "#fcd34d",
      }),
    );
  });
});
