import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { DEMO_ROLES, DemoRole } from '../../../seed/demo-accounts';

export class DemoLoginDto {
  @ApiProperty({
    // Spread: Swagger's `enum` is a mutable array, and DEMO_ROLES is a readonly tuple.
    enum: [...DEMO_ROLES],
    example: 'traveler',
    description: 'Demo persona to sign in as when DEMO_MODE=true.',
  })
  @IsIn(DEMO_ROLES)
  role!: DemoRole;
}
