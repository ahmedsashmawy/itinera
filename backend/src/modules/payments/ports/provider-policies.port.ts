import { BookingView } from './bookings.port';

/**
 * PAY-02 shows the provider's policies before payment. The policies live on
 * P3's `airlines` and P5's `hotels` rows, so this is a read-only seam: P7 never
 * writes them, and a missing provider is an answer, not an exception.
 */
export const PROVIDER_POLICIES = Symbol('PROVIDER_POLICIES');

export interface CancellationTierView {
  daysBefore: number;
  refundPercent: number;
}

export interface BaggagePolicyView {
  freeBags: number;
  maxBagKg: number;
  extraBagPriceMinor: number;
  maxExtraBags: number;
}

export interface ProviderPolicyView {
  policyVersion: number;
  cancellationTiers: CancellationTierView[];
  /** Airline only (FLT-04). */
  baggagePolicy?: BaggagePolicyView;
  /** Hotel only (HTL-09). */
  checkInTime?: string;
  checkOutTime?: string;
}

export interface ProviderPoliciesPort {
  forBooking(booking: BookingView): Promise<ProviderPolicyView | null>;
}

/** The snapshot stored on the booking at acceptance (data-model 9/13, OQ-5). */
export function policySnapshotOf(
  policies: ProviderPolicyView,
  acceptedAt: Date,
): Record<string, unknown> {
  return {
    policyVersion: policies.policyVersion,
    cancellationTiers: policies.cancellationTiers,
    ...(policies.baggagePolicy ? { baggagePolicy: policies.baggagePolicy } : {}),
    ...(policies.checkInTime ? { checkInTime: policies.checkInTime } : {}),
    ...(policies.checkOutTime ? { checkOutTime: policies.checkOutTime } : {}),
    capturedAt: acceptedAt.toISOString(),
  };
}
