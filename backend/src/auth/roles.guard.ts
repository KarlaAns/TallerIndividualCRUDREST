import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

// Compara los roles del usuario autenticado (req.user, puesto por JwtStrategy)
// con los declarados en @Roles(): permite el acceso o responde HTTP 403.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<string[]>('roles', [
      context.getHandler(), context.getClass(),
    ]);
    if (!permitidos?.length) return true;
    const usuario = context.switchToHttp().getRequest().user as { roles?: string[] } | undefined;
    if (permitidos.some(rol => usuario?.roles?.includes(rol))) return true;
    throw new ForbiddenException('Permiso insuficiente');
  }
}
