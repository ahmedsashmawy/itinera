import { Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthContext, CurrentAuth, Roles } from '../../common/auth/auth.decorators';
import { ParseObjectIdPipe } from '../../common/validation/parse-object-id.pipe';
import { UsersService } from './users.service';

/**
 * ACC-07a. The route lives under /api/admin/* but belongs to P1's auth lane;
 * P2 owns the rest of the admin module (accounts, moderation, audit listing).
 */
@ApiTags('Admin')
@ApiCookieAuth('access')
@Roles('admin')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Post(':id/reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reset a user or moderator password to a temporary one (ACC-07a)' })
  @ApiOkResponse({
    description: 'The temporary password, returned once. It forces a change at next login and revokes sessions.',
    schema: {
      example: {
        userId: '6751f2a6b3c4d5e6f7a8b9c0',
        temporaryPassword: 'Xk7mQ2pR9tZa',
        mustChangePassword: true,
      },
    },
  })
  resetPassword(@Param('id', ParseObjectIdPipe) id: string, @CurrentAuth() auth: AuthContext) {
    return this.users.adminResetPassword(auth.userId, id);
  }
}