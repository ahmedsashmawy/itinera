import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lowerTrim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class VerifyEmailQueryDto {
  @ApiProperty({ example: 'opaque-verification-token-from-email' })
  @Transform(trim)
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  token: string;
}

export class ResendVerificationDto {
  @ApiProperty({ example: 'nour@example.com' })
  @Transform(lowerTrim)
  @IsEmail()
  email: string;
}
