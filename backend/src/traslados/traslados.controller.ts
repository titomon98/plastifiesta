import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, Length, Min, ValidateNested } from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { TrasladosService } from './traslados.service.js';

class DetalleTrasladoDto {
  @IsInt() presentacionId: number;
  @IsInt() @Min(1) cantidad: number;
}
class TrasladoDto {
  @IsInt() origenId: number;
  @IsInt() destinoId: number;
  @IsOptional() @IsString() @Length(0, 255) descripcion?: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => DetalleTrasladoDto)
  detalles: DetalleTrasladoDto[];
}
class RecibidoDto {
  @IsInt() detalleId: number;
  @IsInt() @Min(0) cantidad: number;
}
class RecibirDto {
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => RecibidoDto)
  recibidos?: RecibidoDto[];
}

@SoloAdmin()
@Controller('traslados')
export class TrasladosController {
  constructor(private readonly svc: TrasladosService) {}

  @Get() listar(@Query() q: ListaQuery) {
    return this.svc.listar(q.page, q.limit);
  }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number) {
    return this.svc.obtener(id);
  }
  @Post() crear(@Body() d: TrasladoDto, @UsuarioActual() u: Usuario) {
    return this.svc.crear(d, u);
  }
  @Patch(':id/recibir') recibir(
    @Param('id', ParseIntPipe) id: number,
    @Body() d: RecibirDto,
    @UsuarioActual() u: Usuario,
  ) {
    return this.svc.recibir(id, d.recibidos, u);
  }
  @Patch(':id/anular') anular(@Param('id', ParseIntPipe) id: number) {
    return this.svc.anular(id);
  }
}
