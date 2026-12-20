import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { CurrentAuth, AuthContext, Public } from '../../common/auth/auth.decorators';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../../common/auth/session-tokens.service';
import { AuthService } from './auth.service';
import {
  clearAuthCookies,
  readCookie,
  refreshAccessCookie,
  setAuthCookies,
} from './cookies';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DemoLoginDto } from './dto/demo-login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ResendVerificationDto, VerifyEmailQueryDto } from './dto/verify-email.dto';
import { USER_PROFILE_EXAMPLE } from '../users/user-profile';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a guest account and set the auth cookies (ACC-01)' })
  @ApiCreatedResponse({ description: 'The new profile; access and refresh cookies are set.', schema: { example: USER_PROFILE_EXAMPLE } })
  async register(@Body() dto: RegisterDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.register(dto, request);
    setAuthCookies(response, result.tokens.accessToken, result.tokens.refreshToken);
    return result.profile;
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Log in with email and password and set the auth cookies (ACC-04, ACC-05)' })
  @ApiOkResponse({ description: 'The profile; access and refresh cookies are set.', schema: { example: USER_PROFILE_EXAMPLE } })
  async login(@Body() dto: LoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(dto, request);
    setAuthCookies(response, result.tokens.accessToken, result.tokens.refreshToken);
    return result.profile;
  }

  @Public()
  @Post('demo-login')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'One-click demo sign-in for showcase roles when DEMO_MODE=true (ACC-04)' })
  @ApiOkResponse({
    description:
      'The demo account profile; httpOnly access and refresh cookies are set. Returns 404 when DEMO_MODE is not true.',
    schema: { example: USER_PROFILE_EXAMPLE },
  })
  async demoLogin(
    @Body() dto: DemoLoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.demoLogin(dto.role, request);
    setAuthCookies(response, result.tokens.accessToken, result.tokens.refreshToken);
    return result.profile;
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate the refresh token and issue a new access cookie (ACC-19, ACC-06)' })
  @ApiOkResponse({
    description: 'The refresh jti rotated and both cookies were reissued.',
    schema: { example: { rotated: true, user: USER_PROFILE_EXAMPLE } },
  })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.refresh(readCookie(request, REFRESH_COOKIE), request);
    setAuthCookies(response, result.tokens.accessToken, result.tokens.refreshToken);
    return { rotated: true, user: result.profile };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke the session and clear both auth cookies (ACC-06)' })
  @ApiOkResponse({ description: 'The refresh token is revoked on the server.', schema: { example: { revoked: true } } })
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logoutTokens(
      readCookie(request, ACCESS_COOKIE),
      readCookie(request, REFRESH_COOKIE),
    );
    clearAuthCookies(response);
    return { revoked: true };
  }

  @Get('me')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'Return the current user and role from the session (ACC-04, ACC-19)' })
  @ApiOkResponse({ schema: { example: USER_PROFILE_EXAMPLE } })
  me(@CurrentAuth() auth: AuthContext) {
    return this.auth.me(auth.userId);
  }

  @Patch('change-password')
  @HttpCode(200)
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'Change the password with the current one and revoke other sessions (ACC-08)' })
  @ApiOkResponse({ description: 'The password changed; other sessions were revoked.', schema: { example: { success: true } } })
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.changePassword(
      auth.userId,
      auth.sessionId,
      dto.currentPassword,
      dto.newPassword,
    );
    refreshAccessCookie(response, result.accessToken);
    return { success: true };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request a password reset link by email (ACC-07)' })
  @ApiOkResponse({
    description: 'Always returns 200 without revealing whether the email exists.',
    schema: { example: { sent: true } },
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Reset password using a single-use token and revoke all sessions (ACC-07)' })
  @ApiOkResponse({
    description: 'Password updated and all sessions revoked.',
    schema: { example: { reset: true } },
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.newPassword);
  }

  @Public()
  @Get('verify-email')
  @ApiOperation({ summary: 'Verify email address from the 24-hour verification link (ACC-02)' })
  @ApiOkResponse({
    description: 'Email verified; user may now complete bookings.',
    schema: { example: { verified: true } },
  })
  verifyEmail(@Query() query: VerifyEmailQueryDto) {
    return this.auth.verifyEmail(query.token);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resend the email verification link (ACC-02)' })
  @ApiOkResponse({
    description: 'Always returns 200 without revealing account state.',
    schema: { example: { sent: true } },
  })
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.auth.resendVerification(dto.email);
  }
}