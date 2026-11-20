import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { UserRole } from '../../database/schemas/user.schema';

export const IS_PUBLIC_KEY = 'isPublic';
/** Marks a route that needs no session (api-conventions.md section 7). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const OPTIONAL_AUTH_KEY = 'optionalAuth';
/**
 * A route that is public but reads the caller when a session is present, for
 * reads whose answer depends on the viewer (a draft's author, an admin seeing
 * hidden content). A missing or stale cookie is treated as a guest.
 */
export const OptionalAuth = () => SetMetadata(OPTIONAL_AUTH_KEY, true);

export const ROLES_KEY = 'roles';
/** Role gate. Admin-only routes use @Roles('admin'). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthContext {
  userId: string;
  sessionId: string;
  role: UserRole;
  mustChangePassword: boolean;
}

export const CurrentAuth = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext | undefined => {
    const request = context.switchToHttp().getRequest<{ auth?: AuthContext }>();
    return request.auth;
  },
);