import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Min } from 'class-validator';
import { DataSource } from 'typeorm';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { ListaQuery, paginar } from '../common/bd.js';
import { Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CreditosService } from '../ventas/creditos.service.js';
import { Existencia, Movimiento } from './inventario.entities.js';
import { LotesService } from './lotes.service.js';
import { moverExistencia } from './mover-existencia.js';

class ExistenciasQuery extends ListaQuery {
  @IsOptional() @Type(() => Number) @IsInt() ubicacionId?: number;
}
class MovimientosQuery extends ListaQuery {
  @IsOptional() @Type(() => Number) @IsInt() productoId?: number;
  @IsOptional() @Type(() => Number) @IsInt() ubicacionId?: number;
}
class AjusteDto {
  @IsInt() productoId: number;
  @IsInt() ubicacionId: number;
  /** Cantidad contada físicamente (unidad base). */
  @IsInt() @Min(0) cantidad: number;
  @IsString() @Length(3, 120) motivo: string;
}

@Controller()
export class InventarioController {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly creditos: CreditosService,
    private readonly lotes: LotesService,
  ) {}

  /** Existencias por producto y ubicación (sin costos: lo ven ambos roles). */
  @Get('existencias')
  async existencias(@Query() q: ExistenciasQuery) {
    const qb = this.ds
      .getRepository(Existencia)
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.producto', 'p')
      .innerJoinAndSelect('e.ubicacion', 'u')
      .leftJoinAndSelect('p.marca', 'm')
      .leftJoinAndSelect('p.tamano', 't')
      .leftJoinAndSelect('p.presentaciones', 'pr', 'pr.activo = 1')
      .where('p.activo = 1')
      .orderBy('p.nombre')
      .addOrderBy('u.nombre')
      .addOrderBy('pr.unidades');
    if (q.ubicacionId) qb.andWhere('e.ubicacionId = :u', { u: q.ubicacionId });
    if (q.q)
      qb.andWhere(
        `(p.nombre LIKE :q OR m.nombre LIKE :q OR t.nombre LIKE :q
          OR EXISTS (SELECT 1 FROM presentaciones x WHERE x.producto_id = p.id AND x.codigo = :c))`,
        { q: `%${q.q}%`, c: q.q },
      );
    const { skip, take } = paginar(q);
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return { data, total, page: q.page, limit: q.limit };
  }

  /**
   * Campana de alertas (ambos roles; sin costos). Poca existencia: ubicaciones donde un producto tiene
   * menos que su mínimo. Créditos vencidos: fecha acordada pasada y saldo pendiente.
   * Vencimientos: lotes con existencia que vencen dentro de los días de aviso (o ya vencieron).
   * Se calcula al momento, no se guardan notificaciones.
   */
  @Get('alertas')
  async alertas() {
    const pocaExistencia = await this.ds
      .getRepository(Existencia)
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.producto', 'p')
      .innerJoinAndSelect('e.ubicacion', 'u')
      .leftJoinAndSelect('p.marca', 'm')
      .leftJoinAndSelect('p.tamano', 't')
      .leftJoinAndSelect('p.presentaciones', 'pr', 'pr.activo = 1')
      .where('p.activo = 1 AND u.activo = 1 AND p.existenciaMinima > 0 AND e.cantidad < p.existenciaMinima')
      .orderBy('e.cantidad / p.existenciaMinima')
      .addOrderBy('pr.unidades')
      .getMany();
    const [vencimientos, creditosVencidos] = await Promise.all([this.lotes.vencimientos('aviso'), this.creditos.vencidas()]);
    return { pocaExistencia, vencimientos, creditosVencidos };
  }

  /** Conteo físico: registra un movimiento "ajuste" por la diferencia. Nunca se edita la cantidad a mano. */
  @SoloAdmin()
  @Post('existencias/ajuste')
  ajuste(@Body() d: AjusteDto, @UsuarioActual() u: Usuario) {
    return this.ds.transaction(async (m) => {
      await m.findOneByOrFail(Producto, { id: d.productoId });
      const actual = await m.findOne(Existencia, {
        where: { productoId: d.productoId, ubicacionId: d.ubicacionId },
        lock: { mode: 'pessimistic_write' },
      });
      const diferencia = d.cantidad - (actual?.cantidad ?? 0);
      if (diferencia !== 0) {
        await moverExistencia(m, {
          productoId: d.productoId,
          ubicacionId: d.ubicacionId,
          cantidad: diferencia,
          tipo: 'ajuste',
          usuarioId: u.id,
          referencia: d.motivo,
        });
      }
      return { diferencia };
    });
  }

  @SoloAdmin()
  @Get('movimientos')
  async movimientos(@Query() q: MovimientosQuery) {
    const where: Record<string, number> = {};
    if (q.productoId) where.productoId = q.productoId;
    if (q.ubicacionId) where.ubicacionId = q.ubicacionId;
    const [data, total] = await this.ds.getRepository(Movimiento).findAndCount({
      where,
      relations: { producto: true, ubicacion: true, usuario: true },
      order: { id: 'DESC' },
      ...paginar(q),
    });
    return { data, total, page: q.page, limit: q.limit };
  }
}
