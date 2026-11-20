import { Connection, Types } from 'mongoose';

/**
 * P3 owns `airlines`, `airports` and `flights`, and those schemas have not landed
 * on this branch. The Gate B specs still need the collections, so they seed the
 * shapes `docs/design/data-model.md` 7 fixes directly. Nothing here is a schema:
 * when P3's module lands, the seed data moves and these specs keep working.
 */

export interface FlightSeeds {
  airlineId: Types.ObjectId;
  inactiveAirlineId: Types.ObjectId;
  outboundFlightId: Types.ObjectId;
  secondOutboundFlightId: Types.ObjectId;
  inactiveFlightId: Types.ObjectId;
  returnFlightId: Types.ObjectId;
  outboundCabinId: Types.ObjectId;
  secondOutboundCabinId: Types.ObjectId;
  returnCabinId: Types.ObjectId;
  /** The calendar date the outbound flight departs on, in the airport's zone. */
  departureDate: string;
  /** The calendar date the return flight departs on. */
  returnDate: string;
  departureUtc: Date;
  returnDepartureUtc: Date;
}

const ECONOMY_BAGGAGE = { freeBags: 1, maxBagKg: 23 };

const CABINS = [
  { cabinClass: 'economy', capacity: 5, priceMinor: 24_500, ...ECONOMY_BAGGAGE },
  { cabinClass: 'business', capacity: 2, priceMinor: 60_000, freeBags: 2, maxBagKg: 32 },
];

export async function seedFlightWorld(connection: Connection): Promise<FlightSeeds> {
  const airlineId = new Types.ObjectId();
  const inactiveAirlineId = new Types.ObjectId();

  await connection.collection('airlines').insertMany([
    {
      _id: airlineId,
      name: 'EgyptAir',
      code: 'MS',
      isActive: true,
      baggagePolicy: {
        freeBags: 1,
        maxBagKg: 23,
        extraBagPriceMinor: 2_500,
        maxExtraBags: 2,
      },
      cancellationTiers: [
        { daysBefore: 30, refundPercent: 100 },
        { daysBefore: 14, refundPercent: 75 },
        { daysBefore: 7, refundPercent: 50 },
      ],
      policyVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      _id: inactiveAirlineId,
      name: 'Retired Air',
      code: 'RA',
      isActive: false,
      baggagePolicy: {
        freeBags: 1,
        maxBagKg: 20,
        extraBagPriceMinor: 1_000,
        maxExtraBags: 1,
      },
      cancellationTiers: [],
      policyVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);

  await connection
    .collection<{
      _id: string;
      name: string;
      cityId: string;
      countryCode: string;
      timeZone: string;
    }>('airports')
    .insertMany([
    {
      _id: 'CAI',
      name: 'Cairo International',
      cityId: 'cairo',
      countryCode: 'EG',
      timeZone: 'Africa/Cairo',
    },
    {
      _id: 'DXB',
      name: 'Dubai International',
      cityId: 'dubai',
      countryCode: 'AE',
      timeZone: 'Asia/Dubai',
    },
  ]);

  const { departureDate, returnDate, departureUtc, returnDepartureUtc } = upcomingDates();

  const outboundFlightId = new Types.ObjectId();
  const secondOutboundFlightId = new Types.ObjectId();
  const inactiveFlightId = new Types.ObjectId();
  const returnFlightId = new Types.ObjectId();

  const outboundCabins = cabins();
  const secondOutboundCabins = cabins();
  const returnCabins = cabins();

  await connection.collection('flights').insertMany([
    flightDoc({
      _id: outboundFlightId,
      airlineId,
      flightNumber: 'MS-701',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureUtc,
      durationMin: 215,
      cabins: outboundCabins,
    }),
    flightDoc({
      _id: secondOutboundFlightId,
      airlineId,
      flightNumber: 'MS-702',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureUtc: new Date(departureUtc.getTime() + 5.5 * 60 * 60 * 1000),
      durationMin: 215,
      cabins: secondOutboundCabins,
    }),
    flightDoc({
      _id: inactiveFlightId,
      airlineId: inactiveAirlineId,
      flightNumber: 'RA-100',
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      departureUtc: new Date(departureUtc.getTime() + 1.5 * 60 * 60 * 1000),
      durationMin: 215,
      cabins: cabins(),
    }),
    flightDoc({
      _id: returnFlightId,
      airlineId,
      flightNumber: 'MS-703',
      departureAirportId: 'DXB',
      arrivalAirportId: 'CAI',
      departureUtc: returnDepartureUtc,
      durationMin: 240,
      cabins: returnCabins,
    }),
  ]);

  return {
    airlineId,
    inactiveAirlineId,
    outboundFlightId,
    secondOutboundFlightId,
    inactiveFlightId,
    returnFlightId,
    outboundCabinId: outboundCabins[0]._id,
    secondOutboundCabinId: secondOutboundCabins[0]._id,
    returnCabinId: returnCabins[0]._id,
    departureDate,
    returnDate,
    departureUtc,
    returnDepartureUtc,
  };
}

function cabins(): Array<{
  _id: Types.ObjectId;
  cabinClass: string;
  capacity: number;
  available: number;
  held: number;
  priceMinor: number;
  freeBags: number;
  maxBagKg: number;
}> {
  return CABINS.map((cabin) => ({
    _id: new Types.ObjectId(),
    cabinClass: cabin.cabinClass,
    capacity: cabin.capacity,
    available: cabin.capacity,
    held: 0,
    priceMinor: cabin.priceMinor,
    freeBags: cabin.freeBags,
    maxBagKg: cabin.maxBagKg,
  }));
}

function flightDoc(input: {
  _id: Types.ObjectId;
  airlineId: Types.ObjectId;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: Date;
  durationMin: number;
  cabins: ReturnType<typeof cabins>;
}) {
  return {
    _id: input._id,
    airlineId: input.airlineId,
    flightNumber: input.flightNumber,
    departureAirportId: input.departureAirportId,
    arrivalAirportId: input.arrivalAirportId,
    departureUtc: input.departureUtc,
    arrivalUtc: new Date(input.departureUtc.getTime() + input.durationMin * 60 * 1000),
    durationMin: input.durationMin,
    status: 'scheduled',
    cabins: input.cabins,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function upcomingDates(): {
  departureDate: string;
  returnDate: string;
  departureUtc: Date;
  returnDepartureUtc: Date;
} {
  const outboundDay = new Date();
  outboundDay.setUTCDate(outboundDay.getUTCDate() + 30);
  const returnDay = new Date(outboundDay);
  returnDay.setUTCDate(returnDay.getUTCDate() + 5);

  const departureUtc = new Date(
    Date.UTC(
      outboundDay.getUTCFullYear(),
      outboundDay.getUTCMonth(),
      outboundDay.getUTCDate(),
      8,
      30,
    ),
  );
  const returnDepartureUtc = new Date(
    Date.UTC(
      returnDay.getUTCFullYear(),
      returnDay.getUTCMonth(),
      returnDay.getUTCDate(),
      8,
      0,
    ),
  );

  return {
    departureDate: isoDate(outboundDay),
    returnDate: isoDate(returnDay),
    departureUtc,
    returnDepartureUtc,
  };
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
