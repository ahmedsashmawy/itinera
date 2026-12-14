import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { AuthContext, CurrentAuth, Roles } from '../../common/auth/auth.decorators';
import { ParseEnumParamPipe } from '../../common/validation/parse-enum.pipe';
import { ParseObjectIdPipe } from '../../common/validation/parse-object-id.pipe';
import { parseObjectId } from '../../common/validation/object-id';
import { ProviderType } from '../../database/schemas/user.schema';
import { AdminService } from './admin.service';
import { AdminAnalyticsService } from './analytics.service';
import { AdminBookingsService } from './bookings.service';
import { ProvidersService } from './providers.service';
import {
  AccountView,
  AccountsQueryDto,
  AdminBookingsQueryDto,
  AdminProvidersQueryDto,
  AnalyticsQueryDto,
  AnalyticsView,
  CreateModeratorDto,
  PROVIDER_TYPES,
  ProviderStatusView,
} from './dto/admin.dto';

/** Administration (P2, ACC-13/14/15/16/17, BON-01). Admin-only via @Roles('admin'). */
@ApiTags('Admin')
@ApiCookieAuth('access')
@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly bookings: AdminBookingsService,
    private readonly analyticsService: AdminAnalyticsService,
    private readonly providers: ProvidersService,
  ) {}

  @Get('accounts')
  @ApiOperation({
    summary: 'ACC-14 - List all accounts (page size 10)',
    description:
      'Name, email, role, status and registration date, plus a moderator provider binding. `?search=`, `?role=` and `?status=` narrow the list. Empty results are `data: []` with `meta`.',
  })
  @ApiOkResponse({
    description: 'One page of accounts; no password hash or lockout state.',
    schema: {
      example: {
        data: [
          {
            _id: '674a1f0e8b3c2a0012ab34cd',
            name: 'Nile Air Moderator',
            email: 'moderator.nileair@example.com',
            role: 'moderator',
            status: 'active',
            providerType: 'airline',
            providerId: '674a1f0e8b3c2a0012ab34ce',
            createdAt: '2026-11-18T10:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (invalid filter or page parameter).' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (admin role required).' })
  listAccounts(@Query() query: AccountsQueryDto) {
    return this.admin.listAccounts(query);
  }

  @Post('moderators')
  @ApiOperation({
    summary: 'ACC-13 - Create a moderator bound to exactly one airline or hotel',
    description:
      'The airline or hotel must already exist. The admin sets the temporary password (validated against the shared rule) and the moderator must change it on first login. The invitation email never fails the request. 409 DUPLICATE for a taken email, 404 for a missing provider.',
  })
  @ApiCreatedResponse({
    type: AccountView,
    description: 'The new moderator with mustChangePassword implied on first login.',
    schema: {
      example: {
        _id: '674a1f0e8b3c2a0012ab34cd',
        name: 'Nile Air Moderator',
        email: 'moderator.nileair@example.com',
        role: 'moderator',
        status: 'active',
        providerType: 'airline',
        providerId: '674a1f0e8b3c2a0012ab34ce',
        createdAt: '2026-11-18T10:00:00.000Z',
      },
    },
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (password or provider rules).' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (missing airline or hotel provider).' })
  @ApiConflictResponse({ description: 'DUPLICATE (email already registered).' })
  createModerator(
    @CurrentAuth() admin: AuthContext,
    @Body() dto: CreateModeratorDto,
  ): Promise<AccountView> {
    return this.admin.createModerator(parseObjectId(admin.userId), dto);
  }

  @Patch('accounts/:id/suspend')
  @ApiOperation({
    summary: 'ACC-15, ACC-16 - Suspend a user or moderator account',
    description:
      'Kills every session immediately (PLAN.md 8.6), sends the account_suspended notification and writes the audit row. Bookings stay valid and content stays visible. Admin accounts cannot be suspended. Idempotent.',
  })
  @ApiOkResponse({
    type: AccountView,
    schema: {
      example: {
        _id: '674a1f0e8b3c2a0012ab34cd',
        name: 'Test Traveller',
        email: 'traveller@example.com',
        role: 'user',
        status: 'suspended',
        createdAt: '2026-11-18T10:00:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (account not found).' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (admin account cannot be suspended).' })
  suspend(
    @CurrentAuth() admin: AuthContext,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<AccountView> {
    return this.admin.suspend(parseObjectId(admin.userId), parseObjectId(id));
  }

  @Patch('accounts/:id/reactivate')
  @ApiOperation({
    summary: 'ACC-15, ACC-16 - Reactivate a suspended account',
    description:
      'Restores active and clears the login lockout. Idempotent for an already active account. A deactivated (ACC-12) account is a different state and returns 409 VERSION_CONFLICT with currentStatus deactivated.',
  })
  @ApiOkResponse({
    type: AccountView,
    schema: {
      example: {
        _id: '674a1f0e8b3c2a0012ab34cd',
        name: 'Test Traveller',
        email: 'traveller@example.com',
        role: 'user',
        status: 'active',
        createdAt: '2026-11-18T10:00:00.000Z',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (account not found).' })
  @ApiConflictResponse({ description: 'VERSION_CONFLICT (deactivated account cannot be reactivated).' })
  reactivate(
    @CurrentAuth() admin: AuthContext,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<AccountView> {
    return this.admin.reactivate(parseObjectId(admin.userId), parseObjectId(id));
  }

  @Get('bookings')
  @ApiOperation({
    summary: 'ACC-17 - Read every flight and hotel booking (page size 10)',
    description:
      'Read-only. Each row carries reference, user, provider, dates, totalMinor, status and the booking date. Filter by `?type=flight|hotel`, `?status=` and an inclusive `?from=`/`?to=` range on the travel date (flight departure / hotel stay). Uses $unionWith when type is omitted.',
  })
  @ApiOkResponse({
    description: 'One page of the flight and hotel union, newest booking first.',
    schema: {
      example: {
        data: [
          {
            _id: '674a1f0e8b3c2a0012ab34d0',
            type: 'flight',
            reference: 'TB7QK2',
            user: { _id: '674a1f0e8b3c2a0012ab34ce', name: 'Test Traveller', email: 't@example.com' },
            provider: { _id: '674a1f0e8b3c2a0012ab34cf', type: 'airline', name: 'Nile Air' },
            dates: { departureUtc: '2026-12-01T08:00:00.000Z' },
            totalMinor: 24500,
            currency: 'EGP',
            status: 'confirmed',
            createdAt: '2026-11-18T09:30:00.000Z',
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  listBookings(@Query() query: AdminBookingsQueryDto) {
    return this.bookings.list(query);
  }

  @Get('providers')
  @ApiOperation({
    summary: 'ACC-13, ACC-15 - List airlines and hotels for moderator assignment and status management',
    description: 'Page size 10. Filter by `?type=airline|hotel`, `?isActive=true|false`, or `?q=`.',
  })
  @ApiOkResponse({
    description: 'One page of airlines and hotels sorted by name.',
    schema: {
      example: {
        data: [
          {
            id: '674a1f0e8b3c2a0012ab34cd',
            type: 'airline',
            name: 'EgyptAir',
            code: 'MS',
            isActive: true,
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  listProviders(@Query() query: AdminProvidersQueryDto) {
    return this.providers.list(query);
  }

  @Patch('providers/:type/:id/deactivate')
  @ApiOperation({
    summary: 'ACC-15 - Deactivate an airline or hotel',
    description:
      'Sets isActive false, releases open pending_payment holds (returning seats and room-nights), notifies bound moderators and users with upcoming Confirmed bookings, and writes the provider_deactivated audit row. Confirmed bookings stay valid. Idempotent.',
  })
  @ApiOkResponse({
    type: ProviderStatusView,
    schema: {
      example: { _id: '674a1f0e8b3c2a0012ab34cd', type: 'airline', name: 'Nile Air', isActive: false },
    },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (provider not found).' })
  deactivateProvider(
    @CurrentAuth() admin: AuthContext,
    @Param('type', new ParseEnumParamPipe(PROVIDER_TYPES, 'type')) type: ProviderType,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<ProviderStatusView> {
    return this.admin.deactivateProvider(parseObjectId(admin.userId), type, parseObjectId(id));
  }

  @Patch('providers/:type/:id/reactivate')
  @ApiOperation({
    summary: 'ACC-15 - Reactivate an airline or hotel',
    description:
      'Reverses the search and booking rules only and writes a `provider_reactivated` audit row when the state changes (GEN-07). No notification. Idempotent.',
  })
  @ApiOkResponse({
    type: ProviderStatusView,
    schema: {
      example: { _id: '674a1f0e8b3c2a0012ab34cd', type: 'airline', name: 'Nile Air', isActive: true },
    },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND (provider not found).' })
  reactivateProvider(
    @CurrentAuth() admin: AuthContext,
    @Param('type', new ParseEnumParamPipe(PROVIDER_TYPES, 'type')) type: ProviderType,
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<ProviderStatusView> {
    return this.admin.reactivateProvider(parseObjectId(admin.userId), type, parseObjectId(id));
  }

  @Get('analytics')
  @ApiOperation({
    summary: 'BON-01 - Bookings and revenue per provider over a period',
    description:
      'Groups Confirmed and Completed bookings by airline or hotel. revenueMinor sums totalMinor in integer minor units (platform currency). `?from=`/`?to=` are inclusive ISO-8601 instants on the booking date; omit both for all time.',
  })
  @ApiOkResponse({
    type: AnalyticsView,
    description: 'Per-provider bookings and revenue with platform totals.',
    schema: {
      example: {
        from: null,
        to: null,
        currency: 'EGP',
        totals: { bookings: 42, revenueMinor: 512000, flightBookings: 27, hotelBookings: 15 },
        providers: [
          { providerType: 'airline', providerId: '674a1f0e8b3c2a0012ab34cf', providerName: 'Nile Air', bookings: 12, revenueMinor: 184000 },
        ],
      },
    },
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (invalid from/to range).' })
  analytics(@Query() query: AnalyticsQueryDto): Promise<AnalyticsView> {
    return this.analyticsService.summary(query);
  }
}
