import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MESSAGE,
  PASSWORD_PATTERN,
} from '../../../common/security/password.rules';

export class RegisterDto {
  @ApiProperty({ example: 'Nour Hassan' })
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'nour@example.com' })
  @IsEmail()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email: string;

  @ApiProperty({ example: 'Cairo2026', description: PASSWORD_MESSAGE })
  @IsString()
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({ example: true, description: 'The mandatory terms-and-privacy consent checkbox (ACC-01).' })
  @IsBoolean()
  @Equals(true, { message: 'You must accept the terms and privacy policy.' })
  consentAccepted: boolean;
}