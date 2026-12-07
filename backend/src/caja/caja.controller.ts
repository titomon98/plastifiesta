import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CajaService } from './caja.service.js';

class AbrirDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) fondoInicial: number;
}
class CerrarDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) efectivoContado: number;
  @IsOptional() @IsString() @Length(0, 255) observaciones?: string;
}
class CajasQuery extends ListaQuery {
  @IsOptional() @Type(() => Number) @IsInt() usuarioId?: number;
}

/** Cada usuario abre y cierra su propia caja. El administrador ve el historial de todas. */
@Controller('caja')
export class CajaController {
  constructor(private readonly svc: CajaService) {}

  @Get('actual') actual(@UsuarioActual() u: Usuario) {
    return this.svc.actual(u);
  }
  @Post('abrir') abrir(@Body() d: AbrirDto, @UsuarioActual() u: Usuario) {
    return this.svc.abrir(d.fondoInicial, u);
  }
  @Post('cerrar') cerrar(@Body() d: CerrarDto, @UsuarioActual() u: Usuario) {
    return this.svc.cerrar(d.efectivoContado, d.observaciones, u);
  }
  @Get() listar(@Query() q: CajasQuery, @UsuarioActual() u: Usuario) {
    return this.svc.listar(q.page, q.limit, u, q.usuarioId);
  }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number, @UsuarioActual() u: Usuario) {
    return this.svc.obtener(id, u);
  }
}
