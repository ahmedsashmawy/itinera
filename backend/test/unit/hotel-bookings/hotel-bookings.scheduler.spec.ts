import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { JobLeaseService } from '../../../src/common/leases/job-lease.service';
import { HotelBookingService } from '../../../src/hotel-bookings/booking/hotel-booking.service';
import { HOTEL_JOBS, HotelBookingsScheduler } from '../../../src/hotel-bookings/hotel-bookings.scheduler';

function build(options: { enabled?: boolean; leaseAcquired?: boolean } = {}) {
  const bookings = {
    expireLapsedHolds: jest.fn().mockResolvedValue(2),
    completeFinishedStays: jest.fn().mockResolvedValue(1),
  };
  const leases = {
    runIfAcquired: jest.fn(async (_job: string, _ttl: number, fn: () => Promise<void>) => {
      if (options.leaseAcquired === false) return false;
      await fn();
      return true;
    }),
  };
  const config = { get: jest.fn().mockReturnValue(options.enabled ?? true) };
  const scheduler = new HotelBookingsScheduler(
    bookings as unknown as HotelBookingService,
    leases as unknown as JobLeaseService,
    config as unknown as ConfigService,
  );
  return { scheduler, bookings, leases, config };
}

describe('HotelBookingsScheduler (PLAN.md 8.7)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('the hold sweep takes its lease, then delegates to expireLapsedHolds (HTL-18)', async () => {
    const { scheduler, bookings, leases } = build();
    await scheduler.sweepLapsedHolds();
    expect(leases.runIfAcquired).toHaveBeenCalledWith(HOTEL_JOBS.holdSweep, 45_000, expect.any(Function));
    expect(bookings.expireLapsedHolds).toHaveBeenCalledTimes(1);
    expect(bookings.completeFinishedStays).not.toHaveBeenCalled();
  });

  it('the completion job takes its lease, then delegates to completeFinishedStays (HTL-23)', async () => {
    const { scheduler, bookings, leases } = build();
    await scheduler.completeFinishedStays();
    expect(leases.runIfAcquired).toHaveBeenCalledWith(HOTEL_JOBS.completion, 45_000, expect.any(Function));
    expect(bookings.completeFinishedStays).toHaveBeenCalledTimes(1);
  });

  it('does nothing when ENABLE_SCHEDULER is off on this machine', async () => {
    const { scheduler, bookings, leases, config } = build({ enabled: false });
    await scheduler.sweepLapsedHolds();
    expect(config.get).toHaveBeenCalledWith('ENABLE_SCHEDULER');
    expect(leases.runIfAcquired).not.toHaveBeenCalled();
    expect(bookings.expireLapsedHolds).not.toHaveBeenCalled();
  });

  it('does not run the work when another machine holds the lease', async () => {
    const { scheduler, bookings } = build({ leaseAcquired: false });
    await scheduler.sweepLapsedHolds();
    expect(bookings.expireLapsedHolds).not.toHaveBeenCalled();
  });

  it('logs a failed run instead of throwing, so the next tick still runs', async () => {
    const { scheduler, bookings } = build();
    bookings.expireLapsedHolds.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(scheduler.sweepLapsedHolds()).resolves.toBeUndefined();
    expect(Logger.prototype.warn).toHaveBeenCalledWith(expect.stringContaining('database unavailable'));
  });
});
