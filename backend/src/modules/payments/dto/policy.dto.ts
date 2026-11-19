import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

/** The server reads userId from the session; the client sends only the version it displayed. */
export class AcceptPoliciesDto {
  @ApiProperty({ example: 1, minimum: 1, description: 'The policyVersion returned by the read route.' })
  @IsInt()
  @Min(1)
  policyVersion: number;
}
