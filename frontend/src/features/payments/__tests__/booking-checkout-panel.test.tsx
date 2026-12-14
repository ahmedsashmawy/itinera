import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, expect, it, vi } from "vitest";
import { CheckoutWithData } from "../booking-checkout-panel";
import type { CheckoutBooking, CheckoutPolicies } from "../checkout-types";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ user: { id: "traveler", role: "user" }, isLoading: false }),
}));
vi.mock("@/components/shared/motion-primitives", () => ({
  AnimatedMoney: () => null,
  AnimatedCountdown: () => null,
}));
vi.mock("../stripe-payment-form", () => ({
  StripePaymentForm: ({
    onSubmitted,
    onDeclined,
  }: {
    onSubmitted: () => void;
    onDeclined: (reason: string) => void;
  }) => (
    <>
      <button onClick={() => onDeclined("Card declined.")}>
        Simulate card decline
      </button>
      <button onClick={onSubmitted}>Simulate completed card form</button>
    </>
  ),
}));

const bookingId = "my-flight";
const paymentId = "booking-payment";
const policiesUrl = `/api/bookings/flight/${bookingId}/policies`;
const acceptUrl = `/api/bookings/flight/${bookingId}/accept-policies`;
const bookingUrl = `/api/flight-bookings/${bookingId}`;
const paymentUrl = `/api/payments/${paymentId}`;

function booking(expiry = Date.now() + 600_000): CheckoutBooking {
  return {
    bookingId,
    status: "pending_payment",
    holdExpiresAt: new Date(expiry).toISOString(),
    totalMinor: 10000,
    segments: [],
    passengers: [
      { name: "Traveler", passengerType: "adult", extraBags: [], feeMinor: 0 },
    ],
  };
}

function policies(
  policyAccepted: boolean,
  policyVersion = 1,
): CheckoutPolicies {
  return {
    bookingType: "flight",
    bookingId,
    policyVersion,
    policyAccepted,
    cancellationTiers: [
      { daysBefore: 7, refundPercent: policyVersion === 1 ? 50 : 75 },
    ],
  };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function show(initialPolicies: CheckoutPolicies, initialBooking = booking()) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <CheckoutWithData
        bookingType="flight"
        bookingId={bookingId}
        booking={initialBooking}
        policies={initialPolicies}
      />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/");
});

it("requires acceptance of the latest policy version before creating a payment", async () => {
  let acceptCurrent!: (response: Response) => void;
  const currentAcceptance = new Promise<Response>((resolve) => {
    acceptCurrent = resolve;
  });
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (
      url === acceptUrl &&
      init?.body === JSON.stringify({ policyVersion: 1 })
    ) {
      return json(
        { error: "VERSION_CONFLICT", message: "Policy version changed." },
        409,
      );
    }
    if (url === policiesUrl) return json(policies(false, 2));
    if (url === bookingUrl) return json(booking());
    if (
      url === acceptUrl &&
      init?.body === JSON.stringify({ policyVersion: 2 })
    )
      return currentAcceptance;
    if (url === "/api/payments")
      return json({ paymentId, clientSecret: "fixture", status: "pending" });
    throw new Error(`Unexpected request to ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  show(policies(false));
  const pay = screen.getByRole("button", { name: "Continue to card payment" });
  expect(pay).toBeDisabled();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "I accept the provider policies" }),
  );
  expect(await screen.findByText("75% refund")).toBeInTheDocument();
  expect(pay).toBeDisabled();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "I accept the provider policies" }),
  );
  expect(pay).toBeDisabled();
  expect(fetchMock.mock.calls.some(([url]) => url === "/api/payments")).toBe(
    false,
  );
  acceptCurrent(
    json({ policyVersion: 2, policyAcceptedAt: new Date().toISOString() }),
  );
  await waitFor(() => expect(pay).toBeEnabled());
  fireEvent.click(pay);
  expect(await screen.findByText("Simulate card decline")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/payments",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ bookingType: "flight", bookingId }),
    }),
  );
});

it("retries the same payment and opens the booking only after the server confirms success", async () => {
  let reads = 0;
  let serverStatus = "pending";
  const fetchMock = vi.fn(async (url: string) => {
    if (url === "/api/payments" || url === `${paymentUrl}/retry`) {
      return json({ paymentId, clientSecret: "fixture", status: "pending" });
    }
    if (url === paymentUrl) {
      reads++;
      return json({
        id: paymentId,
        bookingId,
        bookingType: "flight",
        purpose: "booking",
        status: serverStatus,
      });
    }
    throw new Error(`Unexpected request to ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  show(policies(true));
  fireEvent.click(
    screen.getByRole("button", { name: "Continue to card payment" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Simulate card decline" }),
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Card declined.");
  fireEvent.click(screen.getByRole("button", { name: "Try another card" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Simulate completed card form" }),
  );
  await waitFor(() => expect(reads).toBe(1));
  expect(router.replace).not.toHaveBeenCalled();
  serverStatus = "succeeded";
  await waitFor(
    () =>
      expect(router.replace).toHaveBeenCalledWith(
        `/bookings/flights/${bookingId}`,
      ),
    { timeout: 2200 },
  );
  expect(
    fetchMock.mock.calls.filter(([url]) => url === "/api/payments"),
  ).toHaveLength(1);
  expect(fetchMock).toHaveBeenCalledWith(
    `${paymentUrl}/retry`,
    expect.objectContaining({ method: "POST" }),
  );
});

it("closes checkout when an accepted hold has expired", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  show(policies(true), booking(Date.now() - 1000));
  expect(
    await screen.findByRole("heading", { name: "Hold expired" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Continue to card payment" }),
  ).toBeNull();
  expect(
    screen.getByRole("link", { name: "Search this route again" }),
  ).toHaveAttribute("href", "/flights");
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each(["confirmed", "completed"] as const)(
  "shows a paid confirmation with a booking link for a %s booking",
  (status) => {
    vi.stubGlobal("fetch", vi.fn());
    show(policies(true), { ...booking(), status });
    expect(
      screen.getByText("This booking is already paid and confirmed."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View booking" })).toHaveAttribute(
      "href",
      "/bookings/flights/my-flight",
    );
    expect(
      screen.queryByText("This booking does not require a payment."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Continue to card payment" }),
    ).toBeNull();
  },
);

it("keeps the no-payment wording only for truly non-payable bookings", () => {
  vi.stubGlobal("fetch", vi.fn());
  show(policies(true), { ...booking(), status: "no_payment_required" });
  expect(
    screen.getByText("This booking does not require a payment."),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("This booking is already paid and confirmed."),
  ).not.toBeInTheDocument();
});

it("explains that a cancelled booking has no payment due", () => {
  vi.stubGlobal("fetch", vi.fn());
  show(policies(true), { ...booking(), status: "cancelled" });
  expect(
    screen.getByText("This booking was cancelled. No payment is due."),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("This booking does not require a payment."),
  ).not.toBeInTheDocument();
});
