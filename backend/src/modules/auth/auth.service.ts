import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { verify as verifyHash, hash as hashPassword } from '@node-rs/argon2';
import { Model } from 'mongoose';
import { Request } from 'express';
import { AppError } from '../../common/errors/app-error';
import { platformCurrency } from '../../config/env';
import { isDuplicateKeyError } from '../../common/errors/mongo-errors';
import { IDLE_TIMEOUT_MS, SessionTokensService } from '../../common/auth/session-tokens.service';
import { hashToken, randomToken } from '../../common/security/tokens';
import {
  EmailVerification,
  EmailVerificationDocument,
} from '../../database/schemas/email-verification.schema';
import {
  PasswordResetToken,
  PasswordResetTokenDocument,
} from '../../database/schemas/password-reset-token.schema';
import { User, UserDocument } from '../../database/schemas/user.schema';
import { DEMO_ACCOUNTS, DemoRole } from '../../seed/demo-accounts';
import { MailService } from '../mail/mail.service';
import { toUserProfile, UserProfile } from '../users/user-profile';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { LOCKOUT_MS, MAX_FAILED_ATTEMPTS, recordSuccess } from './lockout';
import { SessionTokens, SessionsService } from './sessions.service';

export interface AuthenticatedResult {
  profile: UserProfile;
  tokens: SessionTokens;
}

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly platformCurrency: string;
  private readonly emailVerificationRequired: boolean;
  private readonly appBaseUrl: string;

  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(EmailVerification.name)
    private readonly emailVerifications: Model<EmailVerificationDocument>,
    @InjectModel(PasswordResetToken.name)
    private readonly passwordResets: Model<PasswordResetTokenDocument>,
    private readonly sessionService: SessionsService,
    private readonly tokens: SessionTokensService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {
    this.platformCurrency = platformCurrency(this.config);
    this.emailVerificationRequired =
      this.config.get<boolean>('EMAIL_VERIFICATION_REQUIRED') ?? false;
    this.appBaseUrl = (this.config.get<string>('APP_BASE_URL') ?? 'http://localhost:3000').replace(
      /\/+$/,
      '',
    );
  }

  /** ACC-01: name, unique email, password rule and consent, then a session. */
  async register(dto: RegisterDto, request: Request): Promise<AuthenticatedResult> {
    const email = dto.email.toLowerCase().trim();

    const existing = await this.users.findOne({ email }).lean().exec();
    if (existing) {
      throw new AppError('DUPLICATE', 'That email address is already registered.', [
        { field: 'email', issue: 'is already registered' },
      ]);
    }

    const now = new Date();
    const passwordHash = await hashPassword(dto.password);

    let user: UserDocument;
    try {
      user = await this.users.create({
        name: dto.name.trim(),
        email,
        passwordHash,
        preferredCurrency: this.platformCurrency,
        role: 'user',
        status: 'active',
        mustChangePassword: false,
        consentAcceptedAt: now,
        // ACC-02 is the bonus that sends and verifies the link; until it lands,
        // the demo flag is false and registration is created verified.
        emailVerifiedAt: this.emailVerificationRequired ? undefined : now,
        failedLoginAttempts: 0,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError('DUPLICATE', 'That email address is already registered.', [
          { field: 'email', issue: 'is already registered' },
        ]);
      }
      throw error;
    }

    if (!user.emailVerifiedAt) {
      await this.issueVerificationEmail(user);
    }

    const tokens = await this.sessionService.start(user, request);
    return { profile: toUserProfile(user), tokens };
  }

  /**
   * ACC-04/ACC-05. Order is status first, then password:
   * locked -> ACCOUNT_LOCKED, suspended -> ACCOUNT_SUSPENDED, deactivated ->
   * generic INVALID_CREDENTIALS, and none of them verifies the password.
   */
  async login(dto: LoginDto, request: Request): Promise<AuthenticatedResult> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.users.findOne({ email }).exec();
    const now = new Date();

    if (!user) {
      throw invalidCredentials();
    }

    if (user.status === 'suspended') {
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended.');
    }
    if (user.status === 'deactivated') {
      throw invalidCredentials();
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
      throw new AppError('ACCOUNT_LOCKED', 'Too many failed sign-in attempts. Try again in 15 minutes.');
    }
    if (user.lockedUntil) {
      await this.users
        .updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0 }, $unset: { lockedUntil: '' } })
        .exec();
      user.lockedUntil = undefined;
      user.failedLoginAttempts = 0;
    }

    const passwordOk = await safeVerify(user.passwordHash, dto.password);
    if (!passwordOk) {
      const incremented = await this.users
        .findOneAndUpdate({ _id: user._id }, { $inc: { failedLoginAttempts: 1 } }, { new: true })
        .exec();
      if ((incremented?.failedLoginAttempts ?? 0) >= MAX_FAILED_ATTEMPTS) {
        const lockedUntil = new Date(now.getTime() + LOCKOUT_MS);
        await this.users
          .updateOne(
            { _id: user._id, failedLoginAttempts: { $gte: MAX_FAILED_ATTEMPTS } },
            { $set: { failedLoginAttempts: 0, lockedUntil } },
          )
          .exec();
        throw new AppError('ACCOUNT_LOCKED', 'Too many failed sign-in attempts. Try again in 15 minutes.');
      }
      throw invalidCredentials();
    }

    const reset = recordSuccess();
    await this.users
      .updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: reset.failedLoginAttempts }, $unset: { lockedUntil: '' } },
      )
      .exec();

    const tokens = await this.sessionService.start(user, request);
    return { profile: toUserProfile(user), tokens };
  }

  /**
   * ACC-04 bonus. One-click sign-in for the showcase personas. The gate is
   * read on every call so a deployment without DEMO_MODE answers 404 instead
   * of leaking that the route exists.
   */
  async demoLogin(role: DemoRole, request: Request): Promise<AuthenticatedResult> {
    if (this.config.get<boolean>('DEMO_MODE') !== true) {
      throw new AppError('NOT_FOUND', 'Not found.');
    }

    const account = DEMO_ACCOUNTS[role];
    const user = await this.users.findOne({ email: account.email.toLowerCase() }).exec();
    if (!user || user.status === 'deactivated') {
      throw new AppError('NOT_FOUND', 'Demo account not found.');
    }
    if (user.status === 'suspended') {
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended.');
    }

    const tokens = await this.sessionService.start(user, request);
    return { profile: toUserProfile(user), tokens };
  }

  /**
   * ACC-19 / ADR-0006. Authenticates with the refresh cookie only, rejects a
   * revoked or 30-minute-idle session, rotates the jti and reissues both cookies.
   */
  async refresh(presentedToken: string | undefined, request: Request): Promise<{ tokens: SessionTokens; profile: UserProfile }> {
    if (!presentedToken) {
      throw new AppError('AUTH_REQUIRED', 'Authentication is required.');
    }

    const { payload, session } = await this.loadRefreshSession(presentedToken);
    const user = await this.users.findById(payload.sub).exec();
    if (!user || user.status !== 'active') {
      await this.sessionService.revoke(String(session._id));
      throw new AppError('AUTH_REQUIRED', 'That session is no longer valid.');
    }

    const tokens = await this.sessionService.rotate(session, user, payload.jti, request);
    return { tokens, profile: toUserProfile(user) };
  }

  async logoutTokens(accessToken: string | undefined, refreshToken: string | undefined): Promise<void> {
    const sessionIds = new Set<string>();
    if (accessToken) {
      try {
        sessionIds.add(this.tokens.verifyAccess(accessToken).sid);
      } catch {
        // An expired access token must not keep the refresh cookie alive.
      }
    }
    if (refreshToken) {
      try {
        sessionIds.add(this.tokens.verifyRefresh(refreshToken).sid);
      } catch {
        // Nothing to revoke for a malformed or already-expired refresh token.
      }
    }
    for (const sessionId of sessionIds) {
      await this.sessionService.revoke(sessionId);
    }
  }

  /** ACC-08: verify the current password, enforce the rule, revoke other sessions. */
  async changePassword(
    userId: string,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ accessToken: string }> {
    const user = await this.users.findById(userId).exec();
    if (!user) {
      throw new AppError('AUTH_REQUIRED', 'Authentication is required.');
    }

    const matches = await safeVerify(user.passwordHash, currentPassword);
    if (!matches) {
      throw new AppError('INVALID_CREDENTIALS', 'The current password is incorrect.');
    }
    if (newPassword === currentPassword) {
      throw new AppError('VALIDATION_FAILED', 'Choose a different password.', [
        { field: 'newPassword', issue: 'must differ from the current password' },
      ]);
    }

    user.passwordHash = await hashPassword(newPassword);
    user.mustChangePassword = false;
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    await user.save();

    await this.sessionService.revokeAll(user._id, sessionId);
    return { accessToken: this.sessionService.refreshAccess(user, sessionId) };
  }

  async me(userId: string): Promise<UserProfile> {
    const user = await this.users.findById(userId).exec();
    if (!user) {
      throw new AppError('AUTH_REQUIRED', 'Authentication is required.');
    }
    return toUserProfile(user);
  }

  /** ACC-07: always returns 200 without revealing whether the email exists. */
  async forgotPassword(email: string): Promise<{ sent: true }> {
    const normalised = email.toLowerCase().trim();
    const user = await this.users.findOne({ email: normalised }).exec();
    if (user && user.status === 'active') {
      const now = new Date();
      await this.passwordResets
        .updateMany(
          {
            userId: user._id,
            usedAt: { $exists: false },
            supersededAt: { $exists: false },
          },
          { $set: { supersededAt: now } },
        )
        .exec();

      const rawToken = randomToken(32);
      await this.passwordResets.create({
        userId: user._id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(now.getTime() + RESET_TTL_MS),
      });

      const resetUrl = `${this.appBaseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await this.sendMailSafe({
        to: user.email,
        subject: 'Reset your password',
        text: `Use this link to reset your password:\n${resetUrl}\n\nThis link expires in 30 minutes and can only be used once.`,
      });
    }
    return { sent: true };
  }

  /** ACC-07: single-use reset token, revokes every active session on success. */
  async resetPassword(token: string, newPassword: string): Promise<{ reset: true }> {
    const now = new Date();
    const record = await this.passwordResets
      .findOneAndUpdate(
        {
          tokenHash: hashToken(token),
          usedAt: { $exists: false },
          supersededAt: { $exists: false },
          expiresAt: { $gt: now },
        },
        { $set: { usedAt: now } },
        { new: true },
      )
      .exec();

    if (!record) {
      throw new AppError('VALIDATION_FAILED', 'Password reset link is invalid or expired.', [
        { field: 'token', issue: 'is invalid, expired, or already used' },
      ]);
    }

    const user = await this.users.findById(record.userId).exec();
    if (!user || user.status !== 'active') {
      throw new AppError('VALIDATION_FAILED', 'Password reset link is invalid or expired.', [
        { field: 'token', issue: 'is invalid, expired, or already used' },
      ]);
    }

    user.passwordHash = await hashPassword(newPassword);
    user.mustChangePassword = false;
    user.failedLoginAttempts = 0;
    user.lockedUntil = undefined;
    await user.save();

    await this.sessionService.revokeAll(user._id);
    return { reset: true };
  }

  /** ACC-02: single-use 24h email verification token. */
  async verifyEmail(token: string): Promise<{ verified: true }> {
    const now = new Date();
    const record = await this.emailVerifications
      .findOneAndUpdate(
        {
          tokenHash: hashToken(token),
          usedAt: { $exists: false },
          expiresAt: { $gt: now },
        },
        { $set: { usedAt: now } },
        { new: true },
      )
      .exec();

    if (!record) {
      throw new AppError('VALIDATION_FAILED', 'Verification link is invalid or expired.', [
        { field: 'token', issue: 'is invalid, expired, or already used' },
      ]);
    }

    const updated = await this.users
      .updateOne({ _id: record.userId, status: 'active' }, { $set: { emailVerifiedAt: now } })
      .exec();
    if (updated.matchedCount !== 1) {
      const target = await this.users.findById(record.userId).select('status').lean().exec();
      if (target?.status === 'suspended') {
        throw new AppError('ACCOUNT_SUSPENDED', 'Your account is suspended.');
      }
      throw new AppError('NOT_FOUND', 'Account not found.');
    }
    return { verified: true };
  }

  /** ACC-02: resend verification link without revealing account existence. */
  async resendVerification(email: string): Promise<{ sent: true }> {
    const normalised = email.toLowerCase().trim();
    const user = await this.users.findOne({ email: normalised }).exec();
    if (user && user.status === 'active' && !user.emailVerifiedAt) {
      await this.issueVerificationEmail(user);
    }
    return { sent: true };
  }

  private async issueVerificationEmail(user: UserDocument): Promise<void> {
    await this.emailVerifications
      .deleteMany({ userId: user._id, usedAt: { $exists: false } })
      .exec();

    const rawToken = randomToken(32);
    await this.emailVerifications.create({
      userId: user._id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });

    const verifyUrl = `${this.appBaseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    await this.sendMailSafe({
      to: user.email,
      subject: 'Verify your email address',
      text: `Welcome to Travel Planning & Booking Platform.\n\nVerify your email address:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    });
  }

  private async sendMailSafe(mail: { to: string; subject: string; text: string }): Promise<void> {
    try {
      await this.mail.send(mail);
    } catch (error) {
      this.logger.warn(
        `Failed to send auth email to ${mail.to}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async loadRefreshSession(presentedToken: string) {
    const payload = this.tokens.verifyRefresh(presentedToken);
    const session = await this.sessionService.findById(payload.sid);
    const now = Date.now();

    if (!session || session.revokedAt || session.expiresAt.getTime() <= now) {
      throw new AppError('AUTH_REQUIRED', 'That session is no longer valid.');
    }
    if (now - session.lastActivityAt.getTime() > IDLE_TIMEOUT_MS) {
      await this.sessionService.revoke(String(session._id));
      throw new AppError('AUTH_REQUIRED', 'The session expired after 30 minutes of inactivity.');
    }
    if (String(session.userId) !== payload.sub) {
      throw new AppError('AUTH_REQUIRED', 'That session is no longer valid.');
    }
    return { payload, session };
  }
}

function invalidCredentials(): AppError {
  return new AppError('INVALID_CREDENTIALS', 'Invalid email or password.');
}

async function safeVerify(hash: string, password: string): Promise<boolean> {
  try {
    return await verifyHash(hash, password);
  } catch {
    return false;
  }
}