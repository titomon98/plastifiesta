import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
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

/**
 * Una sola caja para el negocio: cualquiera la abre, todos venden en ella y quien cobra la cierra contando el efectivo.
 * Cierre a ciegas: totales, esperado, diferencia e historial solo para el administrador.
 */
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
  @SoloAdmin() @Get() listar(@Query() q: ListaQuery) {
    return this.svc.listar(q.page, q.limit);
  }
  @SoloAdmin() @Get(':id') obtener(@Param('id', ParseIntPipe) id: number) {
    return this.svc.obtener(id);
  }
}
