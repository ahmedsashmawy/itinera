import { ApiProperty } from '@nestjs/swagger';

/** Public platform configuration returned by GET /api/reference/config. */
export class ReferenceConfigDto {
  @ApiProperty({ example: 'EGP', description: 'Platform currency (uppercased).' })
  platformCurrency: string;
}
