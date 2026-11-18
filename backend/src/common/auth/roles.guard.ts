import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../errors/app-error';
import { AuthContext, ROLES_KEY } from './auth.decorators';
import { UserRole } from '../../database/schemas/user.schema';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest<{ auth?: AuthContext }>();
    if (!request.auth) {
      throw new AppError('AUTH_REQUIRED', 'Authentication is required.');
    }
    if (!required.includes(request.auth.role)) {
      throw new AppError('FORBIDDEN', 'You do not have permission to perform this action.');
    }
    return true;
  }
}