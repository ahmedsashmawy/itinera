import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MESSAGE,
  PASSWORD_PATTERN,
} from '../../../common/security/password.rules';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ResetPasswordDto {
  @ApiProperty({ example: 'opaque-reset-token-from-email' })
  @Transform(trim)
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  token: string;

  @ApiProperty({ example: 'Alexandria2027', description: PASSWORD_MESSAGE })
  @IsString()
  @MaxLength(PASSWORD_MAX_LENGTH)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
