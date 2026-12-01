import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { ComprasService } from './compras.service.js';

class DetalleCompraDto {
  @IsInt() presentacionId: number;
  @IsInt() @Min(1) cantidad: number;
  @IsNumberString() costoUnitario: string;
}
class CompraDto {
  @IsOptional() @IsUUID() clave?: string;
  @IsInt() proveedorId: number;
  @IsInt() ubicacionId: number;
  @IsOptional() @IsString() @Length(0, 50) numeroDocumento?: string;
  @IsOptional() @IsString() @Length(0, 255) descripcion?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => DetalleCompraDto)
  detalles: DetalleCompraDto[];
}
export class FechasQuery extends ListaQuery {
  @IsOptional() @IsDateString() desde?: string;
  @IsOptional() @IsDateString() hasta?: string;
}

/** Compras y costos: solo administrador. */
@SoloAdmin()
@Controller('compras')
export class ComprasController {
  constructor(private readonly svc: ComprasService) {}

  @Get() listar(@Query() q: FechasQuery) {
    return this.svc.listar(q);
  }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number) {
    return this.svc.obtener(id);
  }
  @Post() crear(@Body() d: CompraDto, @UsuarioActual() u: Usuario) {
    return this.svc.crear(d, u);
  }
  @Patch(':id/anular') anular(@Param('id', ParseIntPipe) id: number, @UsuarioActual() u: Usuario) {
    return this.svc.anular(id, u);
  }
}
