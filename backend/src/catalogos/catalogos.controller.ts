import { Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { InjectRepository } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { Like, Repository } from 'typeorm';
import { AdminOEncargado, SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { ListaQuery, paginar } from '../common/bd.js';
import { Categoria, Cliente, Marca, Proveedor, Tamano, Ubicacion } from './catalogos.entities.js';

// --- DTOs ---
class NombreDto {
  @IsString() @Length(1, 80) nombre: string;
}
class ClienteDto {
  @IsString() @Length(1, 120) nombre: string;
  @IsOptional() @IsString() @Length(1, 20) nit?: string;
  @IsOptional() @IsString() @Length(0, 30) telefono?: string;
  @IsOptional() @IsString() @Length(0, 200) direccion?: string;
  /** null = sin límite. Solo lo toma en cuenta si lo envía el administrador. */
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) limiteCredito?: number | null;
  @IsOptional() @IsString() @Length(0, 120) fiadorNombre?: string;
  @IsOptional() @IsString() @Length(0, 30) fiadorTelefono?: string;
  @IsOptional() @IsString() @Length(0, 20) fiadorDpi?: string;
}
class ProveedorDto {
  @IsString() @Length(1, 150) empresa: string;
  @IsOptional() @IsString() @Length(0, 120) contacto?: string;
  @IsOptional() @IsString() @Length(0, 30) telefono?: string;
  @IsOptional() @IsString() @Length(0, 200) direccion?: string;
  @IsOptional() @IsString() @Length(0, 255) descripcion?: string;
}
class ClienteUpdateDto extends PartialType(ClienteDto) {}
class ProveedorUpdateDto extends PartialType(ProveedorDto) {}
class ActivoDto {
  @IsBoolean() activo: boolean;
}

type ConActivo = { id: number; activo: boolean };

/** Lo que hacían los Controller de catálogos en Laravel: listar, registrar, actualizar, activar/desactivar y select. */
class Catalogo<T extends ConActivo> {
  constructor(
    private readonly repo: Repository<T>,
    private readonly buscarEn: (keyof T & string)[],
    private readonly orden: keyof T & string,
  ) {}

  async listar(q: ListaQuery) {
    const activo = q.activo ?? true;
    const where = q.q
      ? this.buscarEn.map((campo) => ({ activo, [campo]: Like(`%${q.q}%`) }))
      : { activo };
    const [data, total] = await this.repo.findAndCount({
      where: where as any,
      order: { [this.orden]: 'ASC' } as any,
      ...paginar(q),
    });
    return { data, total, page: q.page, limit: q.limit };
  }

  /** Lista corta de activos para los <select>. */
  select() {
    return this.repo.find({ where: { activo: true } as any, order: { [this.orden]: 'ASC' } as any });
  }

  async crear(dto: object) {
    const { identifiers } = await this.repo.insert(dto as any);
    return this.repo.findOneBy({ id: identifiers[0].id } as any);
  }

  async actualizar(id: number, dto: object) {
    const r = await this.repo.update(id, dto as any);
    if (!r.affected) throw new NotFoundException('Registro no encontrado');
    return this.repo.findOneBy({ id } as any);
  }

  async activo(id: number, activo: boolean) {
    const r = await this.repo.update(id, { activo } as any);
    if (!r.affected) throw new NotFoundException('Registro no encontrado');
  }
}

@Controller('categorias')
export class CategoriasController {
  private readonly c: Catalogo<Categoria>;
  constructor(@InjectRepository(Categoria) repo: Repository<Categoria>) {
    this.c = new Catalogo(repo, ['nombre'], 'nombre');
  }
  @Get() listar(@Query() q: ListaQuery) { return this.c.listar(q); }
  @Get('select') select() { return this.c.select(); }
  @SoloAdmin() @Post() crear(@Body() d: NombreDto) { return this.c.crear(d); }
  @SoloAdmin() @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() d: NombreDto) { return this.c.actualizar(id, d); }
  @SoloAdmin() @Patch(':id/activo') activo(@Param('id', ParseIntPipe) id: number, @Body() d: ActivoDto) { return this.c.activo(id, d.activo); }
}

@Controller('marcas')
export class MarcasController {
  private readonly c: Catalogo<Marca>;
  constructor(@InjectRepository(Marca) repo: Repository<Marca>) {
    this.c = new Catalogo(repo, ['nombre'], 'nombre');
  }
  @Get() listar(@Query() q: ListaQuery) { return this.c.listar(q); }
  @Get('select') select() { return this.c.select(); }
  @SoloAdmin() @Post() crear(@Body() d: NombreDto) { return this.c.crear(d); }
  @SoloAdmin() @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() d: NombreDto) { return this.c.actualizar(id, d); }
  @SoloAdmin() @Patch(':id/activo') activo(@Param('id', ParseIntPipe) id: number, @Body() d: ActivoDto) { return this.c.activo(id, d.activo); }
}

@Controller('tamanos')
export class TamanosController {
  private readonly c: Catalogo<Tamano>;
  constructor(@InjectRepository(Tamano) repo: Repository<Tamano>) {
    this.c = new Catalogo(repo, ['nombre'], 'nombre');
  }
  @Get() listar(@Query() q: ListaQuery) { return this.c.listar(q); }
  @Get('select') select() { return this.c.select(); }
  @SoloAdmin() @Post() crear(@Body() d: NombreDto) { return this.c.crear(d); }
  @SoloAdmin() @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() d: NombreDto) { return this.c.actualizar(id, d); }
  @SoloAdmin() @Patch(':id/activo') activo(@Param('id', ParseIntPipe) id: number, @Body() d: ActivoDto) { return this.c.activo(id, d.activo); }
}

@Controller('ubicaciones')
export class UbicacionesController {
  private readonly c: Catalogo<Ubicacion>;
  constructor(@InjectRepository(Ubicacion) repo: Repository<Ubicacion>) {
    this.c = new Catalogo(repo, ['nombre'], 'nombre');
  }
  @Get() listar(@Query() q: ListaQuery) { return this.c.listar(q); }
  @Get('select') select() { return this.c.select(); }
  @SoloAdmin() @Post() crear(@Body() d: NombreDto) { return this.c.crear(d); }
  @SoloAdmin() @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() d: NombreDto) { return this.c.actualizar(id, d); }
  @SoloAdmin() @Patch(':id/activo') activo(@Param('id', ParseIntPipe) id: number, @Body() d: ActivoDto) { return this.c.activo(id, d.activo); }
}

/** El límite de crédito solo lo pone el administrador; si otro rol lo envía, se ignora. */
const sinLimite = <T extends { limiteCredito?: number | null }>(d: T, u: Usuario) => {
  if (u.rol === 'admin') return d;
  const { limiteCredito: _, ...resto } = d;
  return resto;
};

/** Clientes: el vendedor también los registra al vender (igual que en la agrodistribuidora). */
@Controller('clientes')
export class ClientesController {
  private readonly c: Catalogo<Cliente>;
  constructor(@InjectRepository(Cliente) repo: Repository<Cliente>) {
    this.c = new Catalogo(repo, ['nombre', 'nit'], 'nombre');
  }
  @Get() listar(@Query() q: ListaQuery) { return this.c.listar(q); }
  @Get('select') select() { return this.c.select(); }
  @Post() crear(@Body() d: ClienteDto, @UsuarioActual() u: Usuario) { return this.c.crear(sinLimite(d, u)); }
  @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() d: ClienteUpdateDto, @UsuarioActual() u: Usuario) {
    return this.c.actualizar(id, sinLimite(d, u));
  }
  @SoloAdmin() @Patch(':id/activo') activo(@Param('id', ParseIntPipe) id: number, @Body() d: ActivoDto) { return this.c.activo(id, d.activo); }
}

/** Proveedores: solo administrador (privacidad de compras y precios de proveedor). */
@SoloAdmin()
@Controller('proveedores')
export class ProveedoresController {
  private readonly c: Catalogo<Proveedor>;
  constructor(@InjectRepository(Proveedor) repo: Repository<Proveedor>) {
    this.c = new Catalogo(repo, ['empresa', 'contacto'], 'empresa');
  }
  @Get() listar(@Query() q: ListaQuery) { return this.c.listar(q); }
  @AdminOEncargado() @Get('select') select() { return this.c.select(); }
  @Post() crear(@Body() d: ProveedorDto) { return this.c.crear(d); }
  @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() d: ProveedorUpdateDto) { return this.c.actualizar(id, d); }
  @Patch(':id/activo') activo(@Param('id', ParseIntPipe) id: number, @Body() d: ActivoDto) { return this.c.activo(id, d.activo); }
}
