import { afterEach, expect, it, vi } from "vitest";

const loadStripe = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock("@stripe/stripe-js", () => ({ loadStripe }));

afterEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

it("shares one Stripe client promise across checkout and flight changes", async () => {
  vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_test_placeholder");
  const { getStripePromise } = await import("../stripe-client");
  expect(getStripePromise()).toBe(getStripePromise());
  await getStripePromise();
  expect(loadStripe).toHaveBeenCalledTimes(1);
});

it.each(["", "pk_live_placeholder"])(
  "only initializes a test-mode client",
  async (key) => {
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", key);
    const { getStripePromise } = await import("../stripe-client");
    expect(await getStripePromise()).toBeNull();
    expect(loadStripe).not.toHaveBeenCalled();
  },
);
