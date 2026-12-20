import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

/**
 * Header a test sends to opt back into real throttling. The e2e suites fire far
 * more requests than a user ever would, so test runs bypass the limiter unless
 * a spec explicitly asks to be limited.
 */
export const ENFORCE_THROTTLE_HEADER = 'x-test-enforce-throttle';

/**
 * The single rate limiter for the API (GEN-11): a fixed window per route and
 * client, keyed by the throttler name so `@Throttle` can tighten one route
 * without touching the others.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const parentSkip = await super.shouldSkip(context);
    if (parentSkip) return true;

    const req = context.switchToHttp().getRequest<Request | undefined>();
    if (process.env.NODE_ENV === 'test' && req?.headers?.[ENFORCE_THROTTLE_HEADER] !== 'true') {
      return true;
    }
    return false;
  }
}
