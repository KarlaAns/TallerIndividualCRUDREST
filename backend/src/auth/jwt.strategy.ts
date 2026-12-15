import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { InjectRepository } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DataSource, Repository } from 'typeorm';
import { Usuario } from './entities/usuario.entity.js';

/** Contenido que firma AuthService.login() */
interface JwtPayload {
  sub: string;
  username: string;
}

/** Lo que queda en req.user para los controladores y RolesGuard */
export interface UsuarioAutenticado {
  id_usuario: string;
  username: string;
  roles: string[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly db: DataSource,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
  ) {
    // passport-jwt verifica la firma (JWT_SECRET) y el vencimiento (exp) antes de llamar a validate()
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload): Promise<UsuarioAutenticado> {
    // La cuenta debe seguir activa y verificada aunque el token aún no haya vencido
    const usuario = await this.usuarios.findOneBy({ id_usuario: payload.sub });
    if (!usuario || !usuario.estado || !usuario.correo_verificado) {
      throw new UnauthorizedException('Cuenta inactiva o no verificada');
    }
    // Roles actuales desde PostgreSQL: un cambio de rol se aplica sin emitir otro token
    const filas: Array<{ nombre: string }> = await this.db.query(
      `SELECT r.nombre FROM usuario_rol ur
       JOIN rol r ON r.id_rol = ur.id_rol
       WHERE ur.id_usuario = $1 AND ur.estado = TRUE AND r.estado = TRUE`,
      [usuario.id_usuario],
    );
    return { id_usuario: usuario.id_usuario, username: usuario.username, roles: filas.map((f) => f.nombre) };
  }
}
