import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsIn, IsOptional, IsString, Length, MinLength } from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery } from '../common/bd.js';
import { ROLES, type Rol, Usuario } from './usuario.entity.js';
import { UsuariosService } from './usuarios.service.js';

class UsuarioDto {
  @IsString() @Length(1, 80) nombre: string;
  @IsOptional() @IsString() @Length(0, 80) apellido?: string;
  @IsString() @Length(3, 45) usuario: string;
  @IsIn(ROLES) rol: Rol;
  @IsOptional() @IsString() @MinLength(6) password?: string;
}
class UsuarioUpdateDto extends PartialType(UsuarioDto) {}
class ActivoDto {
  @IsBoolean() activo: boolean;
}

@SoloAdmin()
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly svc: UsuariosService) {}

  @Get() listar(@Query() q: ListaQuery) {
    return this.svc.listar(q);
  }
  @Post() crear(@Body() dto: UsuarioDto) {
    return this.svc.crear(dto);
  }
  @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: UsuarioUpdateDto) {
    return this.svc.actualizar(id, dto);
  }
  @Patch(':id/activo') activo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActivoDto,
    @UsuarioActual() yo: Usuario,
  ) {
    return this.svc.cambiarActivo(id, dto.activo, yo);
  }
}
