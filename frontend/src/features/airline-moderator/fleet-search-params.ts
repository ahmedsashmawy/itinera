import { createLoader, parseAsStringLiteral } from 'nuqs/server';
import type { FlightStatus } from './types';

/**
 * FLT-03 URL contract for `/moderator/airline/flights`. `status` is the only
 * filter the fleet page keeps in the address bar, so a filtered fleet can be
 * shared or reloaded. Imported from `nuqs/server` so the server page and the
 * client fleet manager share one parser.
 */
export const FLEET_STATUSES = ['scheduled', 'departed', 'cancelled'] as const satisfies readonly FlightStatus[];

export type FleetStatus = (typeof FLEET_STATUSES)[number];

export const fleetParsers = {
  status: parseAsStringLiteral(FLEET_STATUSES),
};

export const loadFleetParams = createLoader(fleetParsers);

/** Unknown or missing statuses fall back to "all statuses" instead of reaching the backend. */
export function normalizeFleetStatus(status: string | null | undefined): FlightStatus | '' {
  return FLEET_STATUSES.includes(status as FleetStatus) ? (status as FleetStatus) : '';
}
