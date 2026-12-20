import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, PipelineStage, Types } from 'mongoose';

import { buildDateRangeFilter } from '../../common/dates/date-range';
import { platformCurrency } from '../../config/env';
import { BookingStatus } from '../../common/enums/booking-status';
import { buildPage, pageQuery } from '../../common/pagination/pagination';
import { AdminBookingView, AdminBookingsQueryDto, BookingKind } from './dto/admin.dto';

interface AggregatedBooking {
  _id: Types.ObjectId;
  type: BookingKind;
  reference?: string;
  userId: Types.ObjectId;
  providerId?: Types.ObjectId | null;
  status: BookingStatus;
  totalMinor: number;
  createdAt: Date;
  departureUtc?: Date;
  arrivalUtc?: Date;
  checkIn?: string;
  checkOut?: string;
}

interface NamedRow {
  _id: Types.ObjectId;
  name?: string;
  email?: string;
}

/** ACC-17: one read-only page over P4's and P6's booking collections via $unionWith. */
@Injectable()
export class AdminBookingsService {
  private readonly currency: string;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    config: ConfigService,
  ) {
    this.currency = platformCurrency(config);
  }

  async list(query: AdminBookingsQueryDto) {
    const window = pageQuery(query);
    const { flight: flightMatch, hotel: hotelMatch } = this.matchStages(query);

    const flightPipeline: PipelineStage[] = [
      { $match: flightMatch },
      {
        $addFields: {
          firstSegment: { $arrayElemAt: ['$segments', 0] },
          lastSegment: { $arrayElemAt: ['$segments', -1] },
        },
      },
      {
        $lookup: {
          from: 'flights',
          localField: 'firstSegment.flightId',
          foreignField: '_id',
          as: 'flight',
        },
      },
      {
        $project: {
          _id: 1,
          type: { $literal: 'flight' },
          reference: 1,
          userId: 1,
          status: 1,
          totalMinor: 1,
          createdAt: 1,
          providerId: { $arrayElemAt: ['$flight.airlineId', 0] },
          departureUtc: '$firstSegment.departureUtc',
          arrivalUtc: '$lastSegment.arrivalUtc',
        },
      },
    ];

    const hotelPipeline: PipelineStage[] = [
      { $match: hotelMatch },
      {
        $project: {
          _id: 1,
          type: { $literal: 'hotel' },
          reference: 1,
          userId: 1,
          status: 1,
          totalMinor: 1,
          createdAt: 1,
          providerId: '$hotelId',
          checkIn: 1,
          checkOut: 1,
        },
      },
    ];

    const pipeline: PipelineStage[] = [];
    if (!query.type) {
      pipeline.push(...flightPipeline);
      pipeline.push({
        $unionWith: { coll: 'hotel_bookings', pipeline: hotelPipeline },
      } as unknown as PipelineStage);
    } else if (query.type === 'flight') {
      pipeline.push(...flightPipeline);
    } else {
      pipeline.push(...hotelPipeline);
    }

    pipeline.push(
      { $sort: { createdAt: -1, _id: -1 } },
      {
        $facet: {
          rows: [{ $skip: window.skip }, { $limit: window.limit }],
          total: [{ $count: 'value' }],
        },
      },
    );

    const startCollection = query.type === 'hotel' ? 'hotel_bookings' : 'flight_bookings';
    const [result] = await this.connection
      .collection(startCollection)
      .aggregate<{ rows: AggregatedBooking[]; total: Array<{ value: number }> }>(pipeline)
      .toArray();

    const rows = result?.rows ?? [];
    const total = result?.total?.[0]?.value ?? 0;
    return buildPage(await this.toViews(rows), total, window.page);
  }

  /**
   * ACC-17: `from`/`to` bound the booking's TRAVEL dates, not `createdAt`, so the
   * two collections need a per-collection match: a flight matches on its first
   * (outbound) segment's departure, a hotel on its stay overlapping the window.
   */
  private matchStages(query: AdminBookingsQueryDto): {
    flight: Record<string, unknown>;
    hotel: Record<string, unknown>;
  } {
    const flight: Record<string, unknown> = {};
    const hotel: Record<string, unknown> = {};
    if (query.status) {
      flight.status = query.status;
      hotel.status = query.status;
    }

    const travel = buildDateRangeFilter(query.from, query.to);
    if (travel) {
      // Same inclusive instants buildDateRangeFilter produces, compared against
      // the first segment's departure (a Date).
      flight['segments.0.departureUtc'] = travel;
      // checkIn/checkOut are 'YYYY-MM-DD' strings, so the overlap is
      // checkIn <= to AND checkOut >= from on the same calendar dates.
      const from = travel.$gte ? toDateOnly(travel.$gte) : undefined;
      const to = travel.$lte ? toDateOnly(travel.$lte) : undefined;
      if (to) hotel.checkIn = { $lte: to };
      if (from) hotel.checkOut = { $gte: from };
    }

    return { flight, hotel };
  }

  private async toViews(rows: AggregatedBooking[]): Promise<AdminBookingView[]> {
    if (rows.length === 0) return [];

    const userIds = unique(rows.map((row) => row.userId));
    const airlineIds = unique(rows.filter((row) => row.type === 'flight').map((row) => row.providerId));
    const hotelIds = unique(rows.filter((row) => row.type === 'hotel').map((row) => row.providerId));

    const [users, airlines, hotels] = await Promise.all([
      this.named('users', userIds, { name: 1, email: 1 }),
      this.named('airlines', airlineIds, { name: 1 }),
      this.named('hotels', hotelIds, { name: 1 }),
    ]);

    return rows.map((row) => {
      const isFlight = row.type === 'flight';
      const providerId = row.providerId ? row.providerId.toString() : null;
      const provider = providerId ? (isFlight ? airlines : hotels).get(providerId) : undefined;
      const user = users.get(row.userId.toString());

      return {
        _id: row._id.toString(),
        type: row.type,
        reference: row.reference ?? null,
        user: {
          _id: row.userId.toString(),
          name: user?.name ?? null,
          email: user?.email ?? null,
        },
        provider: {
          _id: providerId,
          type: isFlight ? ('airline' as const) : ('hotel' as const),
          name: provider?.name ?? null,
        },
        dates: isFlight
          ? {
              ...(row.departureUtc ? { departureUtc: new Date(row.departureUtc).toISOString() } : {}),
              ...(row.arrivalUtc ? { arrivalUtc: new Date(row.arrivalUtc).toISOString() } : {}),
            }
          : {
              ...(row.checkIn ? { checkIn: row.checkIn } : {}),
              ...(row.checkOut ? { checkOut: row.checkOut } : {}),
            },
        totalMinor: row.totalMinor,
        currency: this.currency,
        status: row.status,
        createdAt: new Date(row.createdAt).toISOString(),
      };
    });
  }

  private async named(
    collection: string,
    ids: Types.ObjectId[],
    projection: Record<string, 1>,
  ): Promise<Map<string, NamedRow>> {
    if (ids.length === 0) return new Map();
    const rows = (await this.connection
      .collection(collection)
      .find({ _id: { $in: ids } })
      .project(projection)
      .toArray()) as NamedRow[];
    return new Map(rows.map((row) => [row._id.toString(), row]));
  }
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function unique(ids: Array<Types.ObjectId | null | undefined>): Types.ObjectId[] {
  return [
    ...new Map(ids.filter((id): id is Types.ObjectId => !!id).map((id) => [id.toString(), id])).values(),
  ];
}
