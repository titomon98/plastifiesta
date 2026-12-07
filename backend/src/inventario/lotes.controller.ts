import { Body, Controller, Get, Post, Put, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min, ValidateIf, ValidateNested } from 'class-validator';
import { AdminOEncargado, SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { LotesService } from './lotes.service.js';

class LotesQuery {
  @Type(() => Number) @IsInt() productoId: number;
  @Type(() => Number) @IsInt() ubicacionId: number;
}
class LoteNuevoDto {
  @IsDateString({ strict: true }) @Length(10, 10) vencimiento: string;
  @IsOptional() @IsString() @Length(0, 40) codigo?: string;
  /** Unidad base. */
  @IsInt() @Min(1) cantidad: number;
}
class RepartoDto {
  @IsInt() productoId: number;
  @IsInt() ubicacionId: number;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => LoteNuevoDto)
  lotes: LoteNuevoDto[];
}
class VencimientosQuery {
  @IsOptional() @IsIn(['aviso', 'vencidos']) filtro?: 'aviso' | 'vencidos';
}
class DiasDto {
  @IsInt() @Min(1) @Max(365) dias: number;
}
class BajaDto {
  @IsOptional() @IsUUID() clave?: string;
  @IsInt() presentacionId: number;
  @IsInt() ubicacionId: number;
  /** null = la parte sin fecha; sin enviarlo en productos sin vencimiento. */
  @ValidateIf((_, v) => v !== null && v !== undefined) @IsInt() loteId?: number | null;
  @IsInt() @Min(1) cantidad: number;
  @IsIn(['vencido', 'danado', 'proveedor']) motivo: 'vencido' | 'danado' | 'proveedor';
  @IsOptional() @IsInt() proveedorId?: number;
  @IsOptional() @IsString() @Length(0, 255) observaciones?: string;
}

/** Lotes, vencimientos y bajas: administrador y encargado. La pérdida al costo solo la ve el administrador. */
@AdminOEncargado()
@Controller()
export class LotesController {
  constructor(private readonly svc: LotesService) {}

  @Get('lotes') delProducto(@Query() q: LotesQuery) {
    return this.svc.delProducto(q.productoId, q.ubicacionId);
  }
  @Post('lotes/repartir') repartir(@Body() d: RepartoDto, @UsuarioActual() u: Usuario) {
    return this.svc.repartir(d, u);
  }
  @Get('vencimientos') async vencimientos(@Query() q: VencimientosQuery) {
    const [dias, lotes, sinFecha] = await Promise.all([this.svc.diasAviso(), this.svc.vencimientos(q.filtro), this.svc.sinFecha()]);
    return { dias, lotes, sinFecha };
  }
  @SoloAdmin() @Put('vencimientos/dias') dias(@Body() d: DiasDto) {
    return this.svc.cambiarDiasAviso(d.dias);
  }
  @Get('bajas') bajas(@Query() q: ListaQuery, @UsuarioActual() u: Usuario) {
    return this.svc.bajas(q.page, q.limit, u);
  }
  @Post('bajas') darDeBaja(@Body() d: BajaDto, @UsuarioActual() u: Usuario) {
    return this.svc.darDeBaja(d, u);
  }
}
