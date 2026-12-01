import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumberString, IsOptional, IsString, Length } from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { ProductosService } from './productos.service.js';

const vacioANull = ({ value }: { value: unknown }) => (value === '' ? null : value);

class ProductoDto {
  @IsOptional() @Transform(vacioANull) @IsString() @Length(1, 60) codigo?: string | null;
  @IsString() @Length(1, 120) nombre: string;
  @IsOptional() @Transform(vacioANull) @IsString() @Length(0, 80) marca?: string | null;
  @IsOptional() @Transform(vacioANull) @IsString() @Length(0, 80) presentacion?: string | null;
  @IsOptional() @Transform(vacioANull) @IsString() @Length(0, 255) descripcion?: string | null;
  @IsOptional() @IsInt() categoriaId?: number | null;
  // Importes como texto decimal ("8.50"): nunca float.
  @IsOptional() @IsNumberString() costo?: string;
  @IsNumberString() precioUnidad: string;
  @IsNumberString() precioMenudeo: string;
  @IsNumberString() precioMayoreo: string;
  @IsOptional() @IsBoolean() tieneVencimiento?: boolean;
}
class ProductoUpdateDto extends PartialType(ProductoDto) {}
class ActivoDto {
  @IsBoolean() activo: boolean;
}
class BuscarQuery {
  @IsString() @Length(1, 120) q: string;
  @IsOptional() @Type(() => Number) @IsInt() ubicacionId?: number;
}

@Controller('productos')
export class ProductosController {
  constructor(private readonly svc: ProductosService) {}

  /** El costo solo viaja si quien pregunta es administrador. */
  @Get() listar(@Query() q: ListaQuery, @UsuarioActual() u: Usuario) {
    return this.svc.listar(q, u.rol === 'admin');
  }
  @Get('buscar') buscar(@Query() q: BuscarQuery) {
    return this.svc.buscar(q.q.trim(), q.ubicacionId);
  }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number, @UsuarioActual() u: Usuario) {
    return this.svc.obtener(id, u.rol === 'admin');
  }
  @SoloAdmin() @Post() crear(@Body() d: ProductoDto) {
    return this.svc.crear(d);
  }
  @SoloAdmin() @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() d: ProductoUpdateDto) {
    return this.svc.actualizar(id, d);
  }
  @SoloAdmin() @Patch(':id/activo') activo(@Param('id', ParseIntPipe) id: number, @Body() d: ActivoDto) {
    return this.svc.activo(id, d.activo);
  }
}
