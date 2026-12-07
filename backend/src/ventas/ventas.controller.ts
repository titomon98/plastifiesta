import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { FechasQuery } from '../compras/compras.controller.js';
import { TIPOS_PRECIO, type TipoPrecio } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { VentasService } from './ventas.service.js';

export class DetalleVentaDto {
  @IsInt() presentacionId: number;
  @IsInt() @Min(1) cantidad: number;
  @IsIn(TIPOS_PRECIO) tipoPrecio: TipoPrecio;
  /** Precio ajustado por el vendedor; sin él se cobra el precio del nivel elegido. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) precioUnitario?: number;
}
class VentaDto {
  @IsOptional() @IsUUID() clave?: string;
  @IsInt() ubicacionId: number;
  @IsOptional() @IsInt() clienteId?: number;
  @IsOptional() @IsString() @Length(1, 20) nit?: string;
  @IsOptional() @IsString() @Length(0, 255) observaciones?: string;
  @IsOptional() @IsInt() cotizacionId?: number;
  @IsOptional() @IsIn(['contado', 'credito']) tipoPago?: 'contado' | 'credito';
  @IsOptional() @IsDateString({ strict: true }) @Length(10, 10) fechaPago?: string;
  @IsOptional() @IsIn(['efectivo', 'transferencia']) metodoPago?: 'efectivo' | 'transferencia';
  @IsOptional() @IsString() @Length(0, 60) referenciaPago?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => DetalleVentaDto)
  detalles: DetalleVentaDto[];
}
class VentasQuery extends FechasQuery {
  @IsOptional() @Type(() => Number) @IsInt() usuarioId?: number;
}

@Controller('ventas')
export class VentasController {
  constructor(private readonly svc: VentasService) {}

  @Get() listar(@Query() q: VentasQuery, @UsuarioActual() u: Usuario) {
    return this.svc.listar(q, u);
  }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number, @UsuarioActual() u: Usuario) {
    return this.svc.obtener(id, u);
  }
  @Post() crear(@Body() d: VentaDto, @UsuarioActual() u: Usuario) {
    return this.svc.crear(d, u);
  }
  /** Pendiente de confirmar con el cliente si el vendedor puede anular. Por ahora solo administrador. */
  @SoloAdmin() @Patch(':id/anular') anular(@Param('id', ParseIntPipe) id: number, @UsuarioActual() u: Usuario) {
    return this.svc.anular(id, u);
  }
}
