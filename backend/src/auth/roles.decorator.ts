import { SetMetadata } from '@nestjs/common';

// Declara qué roles pueden usar un endpoint o un controlador completo
export const Roles = (...roles: string[]) => SetMetadata('roles', roles);
