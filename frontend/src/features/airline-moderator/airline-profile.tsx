import { AirlineLogoCard } from './airline-logo';
import { AirlineProfileForm } from './profile-form';
import { BaggagePolicyForm } from './baggage-policy-form';
import { CancellationPolicyForm } from './cancellation-policy-form';
import type { AirlineProfile } from './types';

/** FLT-01 / FLT-04 / FLT-08 / FLT-09: the airline identity and both policies. */
export function AirlineProfileWorkspace({ airline }: { airline: AirlineProfile }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-6">
        <AirlineLogoCard airline={airline} />
        <AirlineProfileForm airline={airline} />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <BaggagePolicyForm airline={airline} />
        <CancellationPolicyForm airline={airline} />
      </div>
    </div>
  );
}
