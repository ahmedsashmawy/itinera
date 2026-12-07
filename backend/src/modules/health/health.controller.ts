import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { Connection } from 'mongoose';

import { Public } from '../../common/auth/auth.decorators';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Health check for cloud deployment probes (GEN-12, §7.3)' })
  @ApiOkResponse({
    description: 'Application and MongoDB connection are ready.',
    schema: {
      example: {
        status: 'ok',
        db: 'connected',
        timestamp: '2026-12-07T19:00:00.000Z',
      },
    },
  })
  @ApiServiceUnavailableResponse({
    description: 'MongoDB is not connected.',
  })
  check() {
    const timestamp = new Date().toISOString();
    if (this.connection.readyState !== 1) {
      throw new ServiceUnavailableException({
        status: 'degraded',
        db: 'disconnected',
        timestamp,
      });
    }
    return {
      status: 'ok',
      db: 'connected',
      timestamp,
    };
  }
}
