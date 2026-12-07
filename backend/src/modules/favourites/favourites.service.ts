import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';

import { AppError } from '../../common/errors/app-error';
import { isDuplicateKeyError } from '../../common/errors/mongo-errors';
import { Paginated, buildMeta, pageQuery } from '../../common/pagination/pagination';
import { parseObjectId } from '../../common/validation/object-id';
import { CreateFavouriteDto, ListFavouritesQueryDto } from './dto/favourite.dto';
import { Favourite, FavouriteTargetType } from './schemas/favourite.schema';

export interface FavouriteHotelSummary {
  name: string;
  cityId: string;
  countryCode: string;
  starClass: number;
  ratingAvg: number;
  photo: string | null;
}

export interface FavouriteItinerarySummary {
  title: string;
  countries: string[];
  startDate: string;
  dayCount: number;
  visibility: string;
}

export interface FavouriteView {
  id: string;
  targetType: FavouriteTargetType;
  targetId: string;
  target: FavouriteHotelSummary | FavouriteItinerarySummary | null;
  createdAt: string;
}

interface RawHotelRow {
  _id: Types.ObjectId;
  name?: string;
  cityId?: string;
  countryCode?: string;
  starClass?: number;
  ratingAvg?: number;
  photos?: string[];
  isActive?: boolean;
}

interface RawItineraryRow {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title?: string;
  countries?: string[];
  startDate?: string;
  days?: unknown[];
  visibility?: string;
  isHidden?: boolean;
}

@Injectable()
export class FavouritesService {
  constructor(
    @InjectModel(Favourite.name) private readonly favourites: Model<Favourite>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async create(userId: string, dto: CreateFavouriteDto): Promise<FavouriteView> {
    const owner = parseObjectId(userId, 'userId');
    const targetId = parseObjectId(dto.targetId, 'targetId');
    const target = await this.assertValidTarget(owner, dto.targetType, targetId);

    try {
      const created = await this.favourites.create({
        userId: owner,
        targetType: dto.targetType,
        targetId,
      });
      return {
        id: String(created._id),
        targetType: created.targetType,
        targetId: String(created.targetId),
        target,
        createdAt: created.createdAt.toISOString(),
      };
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError('DUPLICATE', 'Already in your favourites.');
      }
      throw error;
    }
  }

  async list(userId: string, query: ListFavouritesQueryDto): Promise<Paginated<FavouriteView>> {
    const owner = parseObjectId(userId, 'userId');
    const filter: Record<string, unknown> = { userId: owner };
    if (query.type) filter.targetType = query.type;

    const window = pageQuery(query);
    const [total, rows] = await Promise.all([
      this.favourites.countDocuments(filter),
      this.favourites
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(window.skip)
        .limit(window.limit)
        .lean()
        .exec(),
    ]);

    const hotelIds = rows
      .filter((row) => row.targetType === 'hotel')
      .map((row) => row.targetId);
    const itineraryIds = rows
      .filter((row) => row.targetType === 'itinerary')
      .map((row) => row.targetId);

    const [hotels, itineraries] = await Promise.all([
      this.loadHotelMap(hotelIds),
      this.loadItineraryMap(itineraryIds),
    ]);

    const data: FavouriteView[] = rows.map((row) => ({
      id: String(row._id),
      targetType: row.targetType,
      targetId: String(row.targetId),
      target:
        row.targetType === 'hotel'
          ? (hotels.get(String(row.targetId)) ?? null)
          : (itineraries.get(String(row.targetId)) ?? null),
      createdAt: new Date(row.createdAt).toISOString(),
    }));

    return { data, meta: buildMeta(total, window.page) };
  }

  async remove(userId: string, id: string): Promise<{ id: string; deleted: true }> {
    const owner = parseObjectId(userId, 'userId');
    const favouriteId = parseObjectId(id, 'id');
    const deleted = await this.favourites
      .findOneAndDelete({ _id: favouriteId, userId: owner })
      .lean()
      .exec();
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Favourite not found.');
    }
    return { id: String(favouriteId), deleted: true };
  }

  private async assertValidTarget(
    viewerId: Types.ObjectId,
    targetType: FavouriteTargetType,
    targetId: Types.ObjectId,
  ): Promise<FavouriteHotelSummary | FavouriteItinerarySummary> {
    if (targetType === 'hotel') {
      const hotel = await this.connection
        .collection<RawHotelRow>('hotels')
        .findOne(
          { _id: targetId, isActive: { $ne: false } },
          { projection: { name: 1, cityId: 1, countryCode: 1, starClass: 1, ratingAvg: 1, photos: 1 } },
        );
      if (!hotel) {
        throw new AppError('NOT_FOUND', 'Hotel not found.');
      }
      return toHotelSummary(hotel);
    }

    const itinerary = await this.connection
      .collection<RawItineraryRow>('itineraries')
      .findOne(
        { _id: targetId, isHidden: { $ne: true } },
        { projection: { userId: 1, visibility: 1, title: 1, countries: 1, startDate: 1, days: 1 } },
      );
    if (!itinerary || itinerary.visibility !== 'public') {
      throw new AppError('NOT_FOUND', 'Itinerary not found.');
    }
    const ownerActive = await this.connection
      .collection('users')
      .findOne(
        { _id: itinerary.userId, status: { $ne: 'deactivated' } },
        { projection: { _id: 1 } },
      );
    if (!ownerActive) {
      throw new AppError('NOT_FOUND', 'Itinerary not found.');
    }
    return toItinerarySummary(itinerary);
  }

  private async loadHotelMap(ids: Types.ObjectId[]): Promise<Map<string, FavouriteHotelSummary>> {
    if (ids.length === 0) return new Map();
    const rows = await this.connection
      .collection<RawHotelRow>('hotels')
      .find(
        { _id: { $in: ids }, isActive: { $ne: false } },
        { projection: { name: 1, cityId: 1, countryCode: 1, starClass: 1, ratingAvg: 1, photos: 1 } },
      )
      .toArray();
    return new Map(rows.map((row) => [String(row._id), toHotelSummary(row)]));
  }

  private async loadItineraryMap(
    ids: Types.ObjectId[],
  ): Promise<Map<string, FavouriteItinerarySummary>> {
    if (ids.length === 0) return new Map();
    const rows = await this.connection
      .collection<RawItineraryRow>('itineraries')
      .find(
        { _id: { $in: ids }, visibility: 'public', isHidden: { $ne: true } },
        { projection: { userId: 1, visibility: 1, title: 1, countries: 1, startDate: 1, days: 1 } },
      )
      .toArray();

    const ownerIds = rows.map((row) => row.userId);
    const activeOwners =
      ownerIds.length > 0
        ? new Set(
            (
              await this.connection
                .collection('users')
                .find(
                  { _id: { $in: ownerIds }, status: { $ne: 'deactivated' } },
                  { projection: { _id: 1 } },
                )
                .toArray()
            ).map((user) => String(user._id)),
          )
        : new Set<string>();

    const map = new Map<string, FavouriteItinerarySummary>();
    for (const row of rows) {
      if (activeOwners.has(String(row.userId))) {
        map.set(String(row._id), toItinerarySummary(row));
      }
    }
    return map;
  }
}

function toHotelSummary(row: RawHotelRow): FavouriteHotelSummary {
  return {
    name: String(row.name ?? ''),
    cityId: String(row.cityId ?? ''),
    countryCode: String(row.countryCode ?? ''),
    starClass: Number(row.starClass ?? 0),
    ratingAvg: Number(row.ratingAvg ?? 0),
    photo: Array.isArray(row.photos) && row.photos.length > 0 ? String(row.photos[0]) : null,
  };
}

function toItinerarySummary(row: RawItineraryRow): FavouriteItinerarySummary {
  return {
    title: String(row.title ?? ''),
    countries: Array.isArray(row.countries) ? row.countries.map(String) : [],
    startDate: String(row.startDate ?? ''),
    dayCount: Array.isArray(row.days) ? row.days.length : 0,
    visibility: String(row.visibility ?? 'private'),
  };
}
