import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, MoreThan } from 'typeorm';
import { codigoError } from '../common/bd.js';
import { aQuetzales, hoyGT } from '../common/dinero.js';
import { cargarPresentaciones } from '../productos/cargar-presentaciones.js';
import { Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Baja, Configuracion, Existencia, Lote, Movimiento } from './inventario.entities.js';
import { moverExistencia } from './mover-existencia.js';

const DIAS_AVISO = 'dias_aviso_vencimiento';

export interface NuevaBaja {
  clave?: string;
  presentacionId: number;
  ubicacionId: number;
  /** Número = ese lote; null = la parte sin fecha. Obligatorio (número o null) en productos con vencimiento. */
  loteId?: number | null;
  cantidad: number;
  motivo: 'vencido' | 'danado' | 'proveedor';
  /** Obligatorio si el motivo es devolución a proveedor. */
  proveedorId?: number;
  observaciones?: string;
}

export interface Reparto {
  productoId: number;
  ubicacionId: number;
  lotes: { vencimiento: string; codigo?: string; cantidad: number }[];
}

@Injectable()
export class LotesService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Días de anticipación del aviso (30 al inicio). */
  async diasAviso(m: EntityManager = this.ds.manager) {
    const c = await m.findOneBy(Configuracion, { clave: DIAS_AVISO });
    return c ? Number(c.valor) : 30;
  }

  async cambiarDiasAviso(dias: number) {
    await this.ds.getRepository(Configuracion).save({ clave: DIAS_AVISO, valor: String(dias) });
    return { dias };
  }

  /** Lotes con existencia de un producto en una ubicación, y cuánto queda sin fecha. */
  async delProducto(productoId: number, ubicacionId: number) {
    const [ex, lotes] = await Promise.all([
      this.ds.getRepository(Existencia).findOneBy({ productoId, ubicacionId }),
      this.ds.getRepository(Lote).find({ where: { productoId, ubicacionId, cantidad: MoreThan(0) }, order: { vencimiento: 'ASC', id: 'ASC' } }),
    ]);
    return { lotes, sinFecha: (ex?.cantidad ?? 0) - lotes.reduce((a, l) => a + l.cantidad, 0) };
  }

  /**
   * Reparte en lotes mercadería que ya estaba sin fecha (la existencia de antes del sistema). No cambia la existencia:
   * por cada lote queda un movimiento que sale de "sin fecha" y otro que entra al lote.
   */
  async repartir(d: Reparto, u: Usuario) {
    await this.ds.transaction(async (m) => {
      const p = await m.findOneBy(Producto, { id: d.productoId });
      if (!p?.tieneVencimiento) throw new BadRequestException('El producto no maneja fecha de vencimiento');
      const ex = await m.findOne(Existencia, { where: { productoId: d.productoId, ubicacionId: d.ubicacionId }, lock: { mode: 'pessimistic_write' } });
      const lotes = await m.find(Lote, { where: { productoId: d.productoId, ubicacionId: d.ubicacionId }, lock: { mode: 'pessimistic_write' } });
      const sinFecha = (ex?.cantidad ?? 0) - lotes.reduce((a, l) => a + l.cantidad, 0);
      const total = d.lotes.reduce((a, l) => a + l.cantidad, 0);
      if (total > sinFecha) throw new BadRequestException(`Solo hay ${sinFecha.toLocaleString('es-GT')} ${p.unidadBase} sin fecha para repartir`);
      const base = { tipo: 'asignacion_lote' as const, productoId: d.productoId, ubicacionId: d.ubicacionId, usuarioId: u.id, referencia: 'existencia sin fecha' };
      for (const l of d.lotes) {
        const codigo = l.codigo?.trim() ?? '';
        await m.query(
          'INSERT INTO lotes (producto_id, ubicacion_id, vencimiento, codigo, cantidad) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE cantidad = cantidad + ?',
          [d.productoId, d.ubicacionId, l.vencimiento, codigo, l.cantidad, l.cantidad],
        );
        const lote = await m.findOneByOrFail(Lote, { productoId: d.productoId, ubicacionId: d.ubicacionId, vencimiento: l.vencimiento, codigo });
        await m.insert(Movimiento, [
          { ...base, cantidad: -l.cantidad, loteId: null },
          { ...base, cantidad: l.cantidad, loteId: lote.id },
        ]);
      }
    });
    return this.delProducto(d.productoId, d.ubicacionId);
  }

  /** Lotes con existencia por fecha de vencimiento; "aviso" = vencen dentro de los días de anticipación (o ya vencieron). */
  async vencimientos(filtro?: 'aviso' | 'vencidos') {
    const dias = await this.diasAviso();
    const hoy = hoyGT();
    const qb = this.ds
      .getRepository(Lote)
      .createQueryBuilder('l')
      .innerJoinAndSelect('l.producto', 'p')
      .innerJoinAndSelect('l.ubicacion', 'u')
      .leftJoinAndSelect('p.marca', 'm')
      .leftJoinAndSelect('p.tamano', 't')
      .leftJoinAndSelect('p.presentaciones', 'pr', 'pr.activo = 1')
      .where('l.cantidad > 0 AND p.activo = 1 AND u.activo = 1')
      .orderBy('l.vencimiento')
      .addOrderBy('p.nombre')
      .addOrderBy('pr.unidades');
    if (filtro === 'vencidos') qb.andWhere('l.vencimiento < :hoy', { hoy });
    if (filtro === 'aviso') qb.andWhere('l.vencimiento <= DATE_ADD(:hoy, INTERVAL :dias DAY)', { hoy, dias });
    return qb.getMany();
  }

  /** Productos con vencimiento que tienen existencia sin fecha registrada (falta repartirla en lotes). */
  async sinFecha() {
    const filas: { id: number; sinFecha: string }[] = await this.ds.query(
      `SELECT e.id, e.cantidad - COALESCE(SUM(l.cantidad), 0) AS sinFecha
         FROM existencias e
         JOIN productos p ON p.id = e.producto_id AND p.tiene_vencimiento = 1 AND p.activo = 1
         JOIN ubicaciones u ON u.id = e.ubicacion_id AND u.activo = 1
         LEFT JOIN lotes l ON l.producto_id = e.producto_id AND l.ubicacion_id = e.ubicacion_id
        GROUP BY e.id, e.cantidad
       HAVING sinFecha > 0`,
    );
    if (!filas.length) return [];
    const ex = await this.ds.getRepository(Existencia).find({
      where: { id: In(filas.map((f) => f.id)) },
      relations: { producto: { marca: true, tamano: true, presentaciones: true }, ubicacion: true },
      order: { producto: { nombre: 'ASC' } },
    });
    return ex.map((e) => ({ ...e, sinFecha: Number(filas.find((f) => Number(f.id) === e.id)!.sinFecha) }));
  }

  /** Bajas recientes. La pérdida al costo solo la ve el administrador. */
  async bajas(page: number, limit: number, u: Usuario) {
    const qb = this.ds
      .getRepository(Baja)
      .createQueryBuilder('b')
      .innerJoinAndSelect('b.producto', 'p')
      .leftJoinAndSelect('p.marca', 'm')
      .leftJoinAndSelect('p.tamano', 't')
      .innerJoinAndSelect('b.presentacion', 'pr')
      .innerJoinAndSelect('b.ubicacion', 'u')
      .innerJoinAndSelect('b.usuario', 'us')
      .leftJoinAndSelect('b.lote', 'l')
      .leftJoinAndSelect('b.proveedor', 'pv')
      .orderBy('b.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (u.rol === 'admin') qb.addSelect('b.perdida');
    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  /** Descuenta una sola vez (la misma clave no da de baja dos veces) y guarda la pérdida al costo de compra. */
  async darDeBaja(d: NuevaBaja, u: Usuario) {
    if (d.clave) {
      const previa = await this.ds.getRepository(Baja).findOneBy({ clave: d.clave });
      if (previa) return { id: previa.id };
    }
    try {
      return await this.ds.transaction(async (m) => {
        const pr = (await cargarPresentaciones(m, [d.presentacionId]))(d.presentacionId);
        if (pr.producto.tieneVencimiento && d.loteId === undefined) throw new BadRequestException('Elija el lote (o "sin fecha")');
        if (d.motivo === 'proveedor' && !d.proveedorId) throw new BadRequestException('Elija el proveedor al que se devuelve');
        const unidades = pr.unidades * d.cantidad;
        const { identifiers } = await m.insert(Baja, {
          clave: d.clave ?? null,
          usuarioId: u.id,
          productoId: pr.productoId,
          presentacionId: pr.id,
          ubicacionId: d.ubicacionId,
          loteId: pr.producto.tieneVencimiento ? (d.loteId ?? null) : null,
          cantidad: d.cantidad,
          unidades,
          motivo: d.motivo,
          proveedorId: d.motivo === 'proveedor' ? d.proveedorId : null,
          observaciones: d.observaciones?.trim() || null,
          perdida: aQuetzales(Math.round(Number(pr.producto.costo) * unidades * 100)),
        });
        const id: number = identifiers[0].id;
        await moverExistencia(m, {
          productoId: pr.productoId,
          ubicacionId: d.ubicacionId,
          cantidad: -unidades,
          tipo: d.motivo === 'proveedor' ? 'devolucion_proveedor' : 'baja',
          usuarioId: u.id,
          referencia: `baja:${id}`,
          loteId: pr.producto.tieneVencimiento ? d.loteId : undefined,
        });
        return { id };
      });
    } catch (e) {
      if (d.clave && codigoError(e) === 'ER_DUP_ENTRY') {
        const previa = await this.ds.getRepository(Baja).findOneBy({ clave: d.clave });
        if (previa) return { id: previa.id };
      }
      throw e;
    }
  }
}
