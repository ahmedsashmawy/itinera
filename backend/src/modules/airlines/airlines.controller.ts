import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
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
import { CurrentAuth, Roles } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { AirlinesService } from './airlines.service';
import {
  CreateAirlineDto,
  ExtraBaggagePolicyDto,
  SetCancellationPolicyDto,
  UpdateAirlineDto,
} from './dto/airline.dto';

/**
 * FLT-01 profile routes plus the two policy writers. `POST /api/airlines/:id/logo`
 * belongs to P2 under GEN-08 and is registered there, so this controller does
 * not invent a second upload path.
 */
@ApiTags('Flights')
@ApiCookieAuth('access')
@Controller('airlines')
export class AirlinesController {
  constructor(private readonly airlines: AirlinesService) {}

  @Post()
  @Roles('admin')
  @ApiOperation({ summary: 'FLT-01: create an airline profile (admin)' })
  @ApiCreatedResponse({ description: 'The created profile; tiers empty, policyVersion 1.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiConflictResponse({ description: 'DUPLICATE airline code' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not an admin)' })
  create(@Body() dto: CreateAirlineDto) {
    return this.airlines.create(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'FLT-01: read an airline profile' })
  @ApiOkResponse({ description: 'The airline profile.' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  get(@Param('id') id: string) {
    return this.airlines.getById(id);
  }

  @Patch(':id')
  @Roles('moderator')
  @ApiOperation({ summary: 'FLT-01: edit your own airline profile (owning moderator)' })
  @ApiOkResponse({ description: 'The updated profile.' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  @ApiConflictResponse({ description: 'DUPLICATE airline code' })
  update(@Param('id') id: string, @Body() dto: UpdateAirlineDto, @CurrentAuth() auth: AuthContext) {
    return this.airlines.update(id, dto, auth);
  }

  @Put(':id/baggage-policy')
  @Roles('moderator')
  @ApiOperation({ summary: 'FLT-04, FLT-08: set the baggage policy (owning moderator)' })
  @ApiOkResponse({ description: 'The policy and the incremented policyVersion.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (extra-bag price must be > 0)' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  setBaggagePolicy(
    @Param('id') id: string,
    @Body() dto: ExtraBaggagePolicyDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.airlines.setBaggagePolicy(id, dto, auth);
  }

  @Put(':id/cancellation-policy')
  @Roles('moderator')
  @ApiOperation({ summary: 'FLT-09: set cancellation tiers (owning moderator)' })
  @ApiOkResponse({ description: 'The tiers and the incremented policyVersion.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (duplicate thresholds)' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  setCancellationPolicy(
    @Param('id') id: string,
    @Body() dto: SetCancellationPolicyDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.airlines.setCancellationPolicy(id, dto, auth);
  }
}
