import { Injectable } from '@nestjs/common';
import { AppError } from '../errors/app-error';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const WALL_CLOCK_PATTERN = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;

/**
 * GEN-06: the one timezone utility. No module converts a local date to UTC or
 * formats an instant on its own.
 *
 * - toUtcRange('2026-11-18', 'Africa/Cairo') -> [2026-11-17T22:00:00Z, 2026-11-18T22:00:00Z)
 * - format(instant, 'Africa/Cairo') -> '2026-11-18T00:00:00+02:00'
 *
 * Offsets are resolved twice so a DST transition day still yields the true
 * local day boundaries.
 */
@Injectable()
export class TimezoneService {
  toUtcRange(localDate: string, ianaZone: string): { start: Date; end: Date } {
    const { year, month, day } = this.parseDate(localDate);
    this.assertZone(ianaZone);

    const start = this.zonedMidnightToUtc(year, month, day, ianaZone);
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
    const end = this.zonedMidnightToUtc(
      nextDay.getUTCFullYear(),
      nextDay.getUTCMonth() + 1,
      nextDay.getUTCDate(),
      ianaZone,
    );

    return { start, end };
  }

  format(instant: Date, ianaZone: string): string {
    this.assertZone(ianaZone);
    this.assertInstant(instant);

    const parts = this.partsAt(instant, ianaZone);
    const offset = this.offsetMs(instant, ianaZone);
    return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}${formatOffset(offset)}`;
  }

  /** The calendar date of an instant in a zone, as YYYY-MM-DD. */
  dateInZone(instant: Date, ianaZone: string): string {
    this.assertZone(ianaZone);
    this.assertInstant(instant);
    const parts = this.partsAt(instant, ianaZone);
    return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  }

  /**
   * FLT-03 / GEN-06: reads a suffix-free wall clock (`2026-12-01T10:00`) as a
   * time in `ianaZone` and returns the UTC instant to store. The zone always
   * comes from the airport record, so a client cannot pick one.
   *
   * The offset is resolved twice: the first pass lands on the wrong side of a
   * DST boundary often enough that one pass is not trustworthy.
   */
  fromLocalDateTime(localDateTime: string, ianaZone: string): Date {
    this.assertZone(ianaZone);
    const { year, month, day, hour, minute } = this.parseLocalDateTime(localDateTime);

    const wallClock = Date.UTC(year, month - 1, day, hour, minute);
    const firstOffset = this.offsetMs(new Date(wallClock), ianaZone);
    const firstCandidate = wallClock - firstOffset;
    const secondOffset = this.offsetMs(new Date(firstCandidate), ianaZone);
    return new Date(secondOffset === firstOffset ? firstCandidate : wallClock - secondOffset);
  }

  /**
   * FLT-17 / GEN-06: the wall clock and zone an instant falls on in an airport,
   * shaped for a detail response rather than for storage.
   */
  localPartsAt(instant: Date, ianaZone: string): { local: string; timeZone: string } {
    this.assertZone(ianaZone);
    this.assertInstant(instant);

    const parts = this.partsAt(instant, ianaZone);
    return {
      local: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`,
      timeZone: ianaZone,
    };
  }

  private assertInstant(instant: Date): void {
    if (!(instant instanceof Date) || Number.isNaN(instant.getTime())) {
      throw new AppError('VALIDATION_FAILED', 'Invalid instant.', [{ field: 'instant', issue: 'invalid date' }]);
    }
  }

  private parseDate(localDate: string): { year: number; month: number; day: number } {
    if (!DATE_PATTERN.test(localDate)) {
      throw new AppError('VALIDATION_FAILED', 'Expected a calendar date in YYYY-MM-DD form.', [
        { field: 'date', issue: `"${localDate}" is not YYYY-MM-DD` },
      ]);
    }
    const [year, month, day] = localDate.split('-').map(Number);
    const probe = new Date(Date.UTC(year, month - 1, day));
    const valid =
      probe.getUTCFullYear() === year && probe.getUTCMonth() + 1 === month && probe.getUTCDate() === day;
    if (!valid) {
      throw new AppError('VALIDATION_FAILED', 'That calendar date does not exist.', [
        { field: 'date', issue: `"${localDate}" is not a real date` },
      ]);
    }
    return { year, month, day };
  }

  private parseLocalDateTime(value: string): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
  } {
    const match = WALL_CLOCK_PATTERN.exec(value);
    if (!match) {
      throw new AppError('VALIDATION_FAILED', 'Expected a local date-time in YYYY-MM-DDTHH:mm form.', [
        { field: 'localDateTime', issue: `"${value}" is not YYYY-MM-DDTHH:mm` },
      ]);
    }

    const { year, month, day } = this.parseDate(match[1]);
    const hour = Number(match[2]);
    const minute = Number(match[3]);
    if (hour > 23 || minute > 59) {
      throw new AppError('VALIDATION_FAILED', 'That local time does not exist.', [
        { field: 'localDateTime', issue: 'hour must be 0-23 and minute 0-59' },
      ]);
    }

    return { year, month, day, hour, minute };
  }

  private zonedMidnightToUtc(year: number, month: number, day: number, zone: string): Date {
    const wallClock = Date.UTC(year, month - 1, day);
    const firstOffset = this.offsetMs(new Date(wallClock), zone);
    let candidate = wallClock - firstOffset;
    const secondOffset = this.offsetMs(new Date(candidate), zone);
    if (secondOffset !== firstOffset) candidate = wallClock - secondOffset;
    return new Date(candidate);
  }

  private partsAt(instant: Date, zone: string) {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const values: Record<string, number> = {};
    for (const part of formatter.formatToParts(instant)) {
      if (part.type !== 'literal') values[part.type] = Number(part.value);
    }
    return {
      year: values.year,
      month: values.month,
      day: values.day,
      hour: values.hour ?? 0,
      minute: values.minute ?? 0,
      second: values.second ?? 0,
    };
  }

  /** Offset of the zone at that instant, in milliseconds east of UTC. */
  private offsetMs(instant: Date, zone: string): number {
    const parts = this.partsAt(instant, zone);
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
  }

  private assertZone(zone: string): void {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zone });
    } catch {
      throw new AppError('VALIDATION_FAILED', 'Unknown IANA time zone.', [
        { field: 'timeZone', issue: `"${zone}" is not an IANA zone` },
      ]);
    }
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function formatOffset(offsetMs: number): string {
  const sign = offsetMs >= 0 ? '+' : '-';
  const minutes = Math.abs(Math.round(offsetMs / 60000));
  return `${sign}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}