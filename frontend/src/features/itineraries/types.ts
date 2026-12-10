import type { PageMeta } from '@/lib/api/types';

/**
 * P8 read models. The generated `schema.d.ts` types request bodies and query
 * params, but `openapi.json` leaves these 200 responses without content, so the
 * shapes mirror `backend/src/itineraries/itinerary.types.ts` and the pure
 * `recalculate()` view it returns.
 */

export type ItineraryVisibility = 'private' | 'public';

export const BUDGET_CATEGORIES = [
  'food',
  'accommodation',
  'in_city_transport',
  'activities',
] as const;

export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const BUDGET_CATEGORY_LABELS: Record<BudgetCategory, string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  in_city_transport: 'In-city transport',
  activities: 'Activities',
};

export type LinkedBookingType = 'flight' | 'hotel';

export interface Activity {
  _id: string;
  name: string;
  description: string;
  /** Local clock time, `HH:mm`. */
  time?: string;
  costMinor?: number;
  currency?: string;
  /** Absolute `/uploads/...` URLs or seed imagery. */
  images: string[];
}

export interface BudgetEntry {
  _id: string;
  category: BudgetCategory;
  amountMinor: number;
  currency: string;
}

export interface LinkedBooking {
  _id: string;
  bookingType: LinkedBookingType;
  bookingId: string;
  amountMinor: number;
  currency: string;
}

export interface ItineraryDay {
  _id: string;
  order: number;
  cityId: string;
  notes?: string;
  activities: Activity[];
  budgets: BudgetEntry[];
  linkedBookings: LinkedBooking[];
  /** `startDate + (order - 1)`, derived by the server. */
  dayDate: string;
}

export interface TransportCost {
  _id: string;
  mode: string;
  fromCityId: string;
  toCityId: string;
  amountMinor: number;
  currency: string;
  dayId: string;
}

/** ITN-09: a maximal run of consecutive days sharing a city. */
export interface CityGroup {
  groupIndex: number;
  cityId: string;
  fromDate: string;
  /** Last day's date; check-out is `toDate + 1`. */
  toDate: string;
  dayCount: number;
  dayIds: string[];
  /** Unconverted minor-unit subtotal per currency present in the run. */
  subtotalByCurrency: Record<string, number>;
}

export interface CategoryTotal {
  category: BudgetCategory;
  plannedMinor: number;
  /** Linked bookings stay in the platform currency (`PAY-04`). */
  actualMinor: number;
}

export interface DayTotal {
  dayId: string;
  plannedMinor: number;
  actualMinor: number;
}

export interface BudgetTotals {
  byCategory: CategoryTotal[];
  byDay: DayTotal[];
  /** ITN-16 intercity transport: grand total only, never a category. */
  transportMinor: number;
  grandTotalMinor: number;
  displayCurrency: string;
  rateDate?: string;
  conversionAvailable: boolean;
}

export interface ItineraryAuthor {
  id: string;
  name: string;
}

export interface Itinerary {
  _id: string;
  userId: string;
  title: string;
  countries: string[];
  startDate: string;
  visibility: ItineraryVisibility;
  version: number;
  days: ItineraryDay[];
  transportCosts: TransportCost[];
  sourceItineraryId?: string;
  sourceAuthorId?: string;
  sourceAuthorName?: string;
  author?: ItineraryAuthor;
  isHidden: boolean;
  createdAt?: string;
  updatedAt?: string;
  cityGroups: CityGroup[];
  totals: BudgetTotals;
}

export interface ItineraryListPage {
  data: Itinerary[];
  meta: PageMeta;
}

/* --------------------------------------------------- editor & finder views */

export interface HotelSearchResult {
  id: string;
  name: string;
  cityId: string;
  countryCode: string;
  priceMinor: number;
  ratingAvg: number;
  ratingCount: number;
  freeRoomCount: number;
  photo?: string;
}

export interface ItineraryHotelsView {
  groupIndex: number;
  cityId: string;
  checkIn: string;
  checkOut: string;
  data: HotelSearchResult[];
  meta: PageMeta;
}

export interface SearchCabin {
  cabinId: string;
  cabinClass: string;
  priceMinor: number;
  available: number;
  freeBags: number;
  maxBagKg: number;
}

export interface SearchFlight {
  flightId: string;
  airlineId: string;
  airlineName: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
  arrivalUtc: string;
  durationMin: number;
  timeZone: string;
  arrivalTimeZone: string;
  cabins: SearchCabin[];
}

export interface ItineraryFlightsView {
  data: SearchFlight[];
  meta: PageMeta;
  returnData?: SearchFlight[];
  returnMeta?: PageMeta;
}

export interface DayInput {
  cityId: string;
  notes?: string;
}

export interface ActivityInput {
  name: string;
  description: string;
  time?: string;
  costMinor?: number;
  currency?: string;
}

export interface BudgetInput {
  category: BudgetCategory;
  amountMinor: number;
  currency: string;
}

export interface TransportCostInput {
  mode: string;
  fromCityId: string;
  toCityId: string;
  amountMinor: number;
  currency: string;
  dayId: string;
}
