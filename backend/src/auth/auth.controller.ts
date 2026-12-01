import { Body, Controller, Get, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { IsString } from 'class-validator';
import { Repository } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Publico, UsuarioActual } from './auth.guard.js';

class LoginDto {
  @IsString() usuario: string;
  @IsString() password: string;
}

// Hash de relleno: un usuario inexistente tarda lo mismo que una contraseña incorrecta.
const HASH_RELLENO = bcrypt.hashSync('relleno', 10);

@Controller('auth')
export class AuthController {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
  ) {}

  @Publico()
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto) {
    const u = await this.usuarios
      .createQueryBuilder('u')
      .addSelect('u.password')
      .where('u.usuario = :usuario AND u.activo = 1', { usuario: dto.usuario.trim() })
      .getOne();
    const ok = await bcrypt.compare(dto.password, u?.password ?? HASH_RELLENO);
    if (!u || !ok) throw new UnauthorizedException('Usuario o contraseña incorrectos');
    const { password: _, ...usuario } = u;
    return { token: await this.jwt.signAsync({ sub: u.id }), usuario };
  }

  @Get('me')
  me(@UsuarioActual() usuario: Usuario) {
    return usuario;
  }
}
