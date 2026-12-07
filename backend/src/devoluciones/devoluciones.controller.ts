import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Min, ValidateNested } from 'class-validator';
import { AdminOEncargado, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { DevolucionesService } from './devoluciones.service.js';

class DetalleDevolucionDto {
  @IsInt() detalleVentaId: number;
  @IsInt() @Min(1) cantidad: number;
  @IsBoolean() buenEstado: boolean;
}
class DevolucionDto {
  @IsOptional() @IsUUID() clave?: string;
  @IsInt() ventaId: number;
  @IsOptional() @IsIn(['efectivo', 'transferencia']) metodoReembolso?: 'efectivo' | 'transferencia';
  @IsOptional() @IsString() @Length(0, 255) observaciones?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => DetalleDevolucionDto)
  detalles: DetalleDevolucionDto[];
}

@AdminOEncargado()
@Controller('devoluciones')
export class DevolucionesController {
  constructor(private readonly svc: DevolucionesService) {}

  @Get() listar(@Query() q: ListaQuery) {
    return this.svc.listar(q.page, q.limit);
  }
  /** Venta con lo que aún se puede devolver de cada línea (también ventas de otros vendedores). */
  @Get('venta/:id') venta(@Param('id', ParseIntPipe) id: number) {
    return this.svc.venta(id);
  }
  @Post() crear(@Body() d: DevolucionDto, @UsuarioActual() u: Usuario) {
    return this.svc.crear(d, u);
  }
}
