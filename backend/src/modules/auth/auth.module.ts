import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { APP_GUARD } from '@nestjs/core';
import {
  EmailVerification,
  EmailVerificationSchema,
} from '../../database/schemas/email-verification.schema';
import {
  PasswordResetToken,
  PasswordResetTokenSchema,
} from '../../database/schemas/password-reset-token.schema';
import { Session, SessionSchema } from '../../database/schemas/session.schema';
import { User, UserSchema } from '../../database/schemas/user.schema';
import { SessionGuard, RolesGuard } from '../../common/auth';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionsService } from './sessions.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Session.name, schema: SessionSchema },
      { name: EmailVerification.name, schema: EmailVerificationSchema },
      { name: PasswordResetToken.name, schema: PasswordResetTokenSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionsService,
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService, SessionsService],
})
export class AuthModule {}