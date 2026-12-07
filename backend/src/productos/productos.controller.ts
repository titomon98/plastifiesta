import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { ProductosService } from './productos.service.js';

const vacioANull = ({ value }: { value: unknown }) => (value === '' ? null : value);

class PresentacionDto {
  /** Con id se actualiza; sin id es nueva. Las que ya no vienen se desactivan. */
  @IsOptional() @IsInt() id?: number;
  @IsString() @Length(1, 40) nombre: string;
  @IsInt() @Min(1) unidades: number;
  @IsOptional() @Transform(vacioANull) @IsString() @Length(1, 60) codigo?: string | null;
  // Importes como texto decimal ("8.50"): nunca float.
  @IsNumberString() precioUnidad: string;
  @IsNumberString() precioMenudeo: string;
  @IsNumberString() precioMayoreo: string;
}

class ProductoDto {
  @IsString() @Length(1, 120) nombre: string;
  @IsOptional() @IsString() @Length(1, 30) unidadBase?: string;
  @IsOptional() @IsInt() marcaId?: number | null;
  @IsOptional() @IsInt() tamanoId?: number | null;
  @IsOptional() @Transform(vacioANull) @IsString() @Length(0, 255) descripcion?: string | null;
  @IsOptional() @IsInt() categoriaId?: number | null;
  /** Costo por unidad base (hasta 6 decimales). */
  @IsOptional() @IsNumberString() costo?: string;
  @IsOptional() @IsInt() @Min(0) existenciaMinima?: number;
  @IsOptional() @IsBoolean() tieneVencimiento?: boolean;
  @IsArray() @ArrayMinSize(1, { message: 'El producto necesita al menos una presentación' })
  @ValidateNested({ each: true }) @Type(() => PresentacionDto)
  presentaciones: PresentacionDto[];
}
export type DatosProducto = Omit<Partial<ProductoDto>, 'presentaciones'> & { presentaciones?: PresentacionDto[] };
class ProductoUpdateDto extends PartialType(ProductoDto) {}
class ActivoDto {
  @IsBoolean() activo: boolean;
}
class BuscarQuery {
  @IsOptional() @IsString() @Length(1, 120) q?: string;
  /** "3,7,12": presentaciones por id (cotización que se convierte en venta). */
  @IsOptional() @Transform(({ value }) => String(value).split(',').map(Number)) @IsInt({ each: true }) ids?: number[];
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
    if (!q.q?.trim() && !q.ids?.length) return [];
    return this.svc.buscar(q.q?.trim() ?? '', q.ubicacionId, q.ids);
  }
  /** Código de barras interno libre para una presentación que no trae código de fábrica. */
  @SoloAdmin() @Get('codigo-nuevo') codigoNuevo() {
    return this.svc.codigoNuevo();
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
