import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';

import { Public } from '../../common/auth/auth.decorators';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  @Public()
  @SkipThrottle()
  @ApiOperation({ summary: 'Health check for cloud deployment probes (GEN-12, §7.3)' })
  @ApiOkResponse({
    description: 'Application and MongoDB connection are ready.',
    schema: {
      example: {
        status: 'ok',
        db: 'connected',
        latencyMs: 1.42,
        timestamp: '2026-12-07T19:00:00.000Z',
      },
    },
  })
  @ApiServiceUnavailableResponse({
    description: 'MongoDB is not connected.',
  })
  async check() {
    const timestamp = new Date().toISOString();
    // readyState 1 is Connected; the ping below proves the socket is alive and
    // not merely a stale driver state.
    if (this.connection.readyState !== 1 || !this.connection.db) {
      throw new ServiceUnavailableException({
        status: 'degraded',
        db: 'disconnected',
        timestamp,
      });
    }

    const start = process.hrtime.bigint();
    try {
      await this.connection.db.admin().command({ ping: 1 });
    } catch {
      throw new ServiceUnavailableException({
        status: 'degraded',
        db: 'disconnected',
        timestamp,
      });
    }
    const latencyMs = Math.round(Number(process.hrtime.bigint() - start) / 1e4) / 100;

    return {
      status: 'ok',
      db: 'connected',
      latencyMs,
      timestamp,
    };
  }
}
