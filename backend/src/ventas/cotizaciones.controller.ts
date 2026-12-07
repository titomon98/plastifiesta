import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, ValidateNested } from 'class-validator';
import { UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CotizacionesService } from './cotizaciones.service.js';
import { DetalleVentaDto } from './ventas.controller.js';

class CotizacionDto {
  @IsOptional() @IsUUID() clave?: string;
  @IsOptional() @IsInt() clienteId?: number;
  @IsOptional() @IsString() @Length(0, 120) nombreCliente?: string;
  @IsOptional() @IsString() @Length(0, 20) telefono?: string;
  @IsDateString() validaHasta: string;
  @IsOptional() @IsString() @Length(0, 255) observaciones?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => DetalleVentaDto)
  detalles: DetalleVentaDto[];
}
class CotizacionesQuery extends ListaQuery {
  @IsOptional() @IsIn(['pendiente', 'convertida', 'anulada']) estado?: string;
}

/** Cualquier usuario con sesión cotiza; cada quien ve las suyas y el administrador todas. Sin costos. */
@Controller('cotizaciones')
export class CotizacionesController {
  constructor(private readonly svc: CotizacionesService) {}

  @Get() listar(@Query() q: CotizacionesQuery, @UsuarioActual() u: Usuario) {
    return this.svc.listar(q, u);
  }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number, @UsuarioActual() u: Usuario) {
    return this.svc.obtener(id, u);
  }
  @Post() crear(@Body() d: CotizacionDto, @UsuarioActual() u: Usuario) {
    return this.svc.crear(d, u);
  }
  @Patch(':id/anular') anular(@Param('id', ParseIntPipe) id: number, @UsuarioActual() u: Usuario) {
    return this.svc.anular(id, u);
  }
}
