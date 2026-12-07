import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rol, Usuario } from '../usuarios/usuario.entity.js';

const PUBLICO = 'publico';
const ROLES_KEY = 'roles';

/** Ruta sin sesión (solo el login). */
export const Publico = () => SetMetadata(PUBLICO, true);
/** Limita la ruta (o el controlador) a estos roles. Sin @Roles: cualquier usuario con sesión. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);
export const SoloAdmin = () => Roles('admin');
/** Administrador o encargado (ingreso de mercadería sin costos). */
export const AdminOEncargado = () => Roles('admin', 'encargado');
/** Usuario autenticado, cargado de la base en cada petición. */
export const UsuarioActual = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Usuario => ctx.switchToHttp().getRequest().usuario,
);

/** Guard global: valida el JWT, recarga el usuario (activo y rol actuales) y aplica @Roles. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const destinos = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLICO, destinos)) return true;

    const req = ctx.switchToHttp().getRequest();
    const [tipo, token] = String(req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException('Inicie sesión');

    let sub: number;
    try {
      sub = (await this.jwt.verifyAsync<{ sub: number }>(token)).sub;
    } catch {
      throw new UnauthorizedException('La sesión venció, vuelva a ingresar');
    }
    const usuario = await this.usuarios.findOneBy({ id: sub, activo: true });
    if (!usuario) throw new UnauthorizedException('Usuario inactivo');
    req.usuario = usuario;

    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES_KEY, destinos);
    if (roles && !roles.includes(usuario.rol)) throw new ForbiddenException('No tiene permiso para esta acción');
    return true;
  }
}
