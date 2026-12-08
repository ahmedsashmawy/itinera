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
vi.mock("../stripe-client", () => ({
  getStripePromise: () => Promise.resolve(stripe),
}));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: ReactNode }) => children,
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
});
