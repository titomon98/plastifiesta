import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { cajaAbierta } from '../caja/caja.service.js';
import { codigoError } from '../common/bd.js';
import { aCentavos, aQuetzales } from '../common/dinero.js';
import { Movimiento } from '../inventario/inventario.entities.js';
import { moverExistencia } from '../inventario/mover-existencia.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { DetalleVenta, Venta } from '../ventas/ventas.entities.js';
import { DetalleDevolucion, Devolucion } from './devolucion.entity.js';

export interface NuevaDevolucion {
  clave?: string;
  ventaId: number;
  metodoReembolso?: 'efectivo' | 'transferencia';
  observaciones?: string;
  detalles: { detalleVentaId: number; cantidad: number; buenEstado: boolean }[];
}

/** Devoluciones de cliente: administrador y encargado (sale dinero de la caja). Sin costos para el encargado. */
@Injectable()
export class DevolucionesService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Venta con lo que aún se puede devolver de cada línea. */
  async venta(id: number, m: EntityManager = this.ds.manager) {
    const v = await m.findOne(Venta, { where: { id }, relations: { cliente: true, usuario: true, detalles: { producto: true, presentacion: true } } });
    if (!v) throw new NotFoundException('Venta no encontrada');
    const devueltas: { id: number; n: string }[] = v.detalles.length
      ? await m.query(
          `SELECT dd.detalle_venta_id AS id, SUM(dd.cantidad) AS n FROM detalle_devoluciones dd WHERE dd.detalle_venta_id IN (?) GROUP BY dd.detalle_venta_id`,
          [v.detalles.map((d) => d.id)],
        )
      : [];
    const detalles = v.detalles.map((d) => {
      const devuelto = Number(devueltas.find((x) => Number(x.id) === d.id)?.n ?? 0);
      return { ...d, devuelto, puedeDevolver: d.cantidad - devuelto };
    });
    return { ...v, detalles };
  }

  async listar(page: number, limit: number) {
    const [data, total] = await this.ds.getRepository(Devolucion).findAndCount({
      relations: { usuario: true, venta: { cliente: true }, detalles: { producto: true, presentacion: true } },
      order: { id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit };
  }

  async crear(d: NuevaDevolucion, u: Usuario) {
    if (d.clave) {
      const previa = await this.ds.getRepository(Devolucion).findOneBy({ clave: d.clave });
      if (previa) return previa;
    }
    try {
      const id = await this.ds.transaction(async (m) => {
        // Bloquea la venta: dos devoluciones simultáneas no devuelven de más ni dejan mal el saldo.
        const v = await m.findOne(Venta, { where: { id: d.ventaId }, lock: { mode: 'pessimistic_write' } });
        if (!v || v.estado !== 'activa') throw new NotFoundException('Venta no encontrada o anulada');
        const actual = await this.venta(v.id, m);
        const costos = await m
          .createQueryBuilder(DetalleVenta, 'd')
          .select(['d.id', 'd.costoUnitario'])
          .where({ id: In(d.detalles.map((x) => x.detalleVentaId)) })
          .getMany();
        let total = 0;
        const lineas = d.detalles.map((x) => {
          const det = actual.detalles.find((y) => y.id === x.detalleVentaId);
          if (!det) throw new BadRequestException('Línea de otra venta');
          if (x.cantidad > det.puedeDevolver)
            throw new BadRequestException(`${det.producto.nombre}: solo se pueden devolver ${det.puedeDevolver} ${det.presentacion.nombre}`);
          const sub = aCentavos(det.precioUnitario) * x.cantidad;
          total += sub;
          return { ...x, det, sub, costo: costos.find((c) => c.id === det.id)!.costoUnitario };
        });

        const aSaldo = v.tipoPago === 'credito' ? Math.min(total, aCentavos(v.saldo)) : 0;
        const reembolso = total - aSaldo;
        const caja = reembolso > 0 ? await cajaAbierta(m, u, 'reembolsar') : null;
        if (aSaldo) await m.update(Venta, { id: v.id }, { saldo: aQuetzales(aCentavos(v.saldo) - aSaldo) });

        const { identifiers } = await m.insert(Devolucion, {
          clave: d.clave ?? null,
          ventaId: v.id,
          usuarioId: u.id,
          cajaId: caja?.id ?? null,
          total: aQuetzales(total),
          aSaldo: aQuetzales(aSaldo),
          reembolso: aQuetzales(reembolso),
          metodoReembolso: reembolso > 0 ? (d.metodoReembolso ?? 'efectivo') : null,
          observaciones: d.observaciones?.trim() || null,
        });
        const devolucionId: number = identifiers[0].id;
        for (const l of lineas) {
          // Unidad base que salió por cada presentación en esa venta (queda fija aunque la presentación cambie).
          const unidades = (l.det.unidades / l.det.cantidad) * l.cantidad;
          await m.insert(DetalleDevolucion, {
            devolucionId,
            detalleVentaId: l.det.id,
            productoId: l.det.productoId,
            presentacionId: l.det.presentacionId,
            cantidad: l.cantidad,
            unidades,
            buenEstado: l.buenEstado,
            precioUnitario: l.det.precioUnitario,
            subtotal: aQuetzales(l.sub),
            costoUnitario: l.costo,
          });
          if (l.buenEstado) await this.regresar(m, v, l.det.productoId, unidades, u, devolucionId);
        }
        return devolucionId;
      });
      return this.ds.getRepository(Devolucion).findOneOrFail({ where: { id }, relations: { detalles: true } });
    } catch (e) {
      if (d.clave && codigoError(e) === 'ER_DUP_ENTRY') {
        const previa = await this.ds.getRepository(Devolucion).findOneBy({ clave: d.clave });
        if (previa) return previa;
      }
      throw e;
    }
  }

  /** Regresa unidades a los lotes de donde salieron en esa venta (lo último que salió, primero). */
  private async regresar(m: EntityManager, v: Venta, productoId: number, unidades: number, u: Usuario, devolucionId: number) {
    const movs = await m.find(Movimiento, {
      where: { referencia: `venta:${v.id}`, productoId, tipo: In(['venta', 'devolucion_cliente']) },
      order: { id: 'DESC' },
    });
    // Salió (negativo) menos lo ya devuelto (positivo) = lo que aún puede regresar a cada lote.
    const porLote = new Map<number | null, number>();
    for (const x of movs) porLote.set(x.loteId, (porLote.get(x.loteId) ?? 0) - x.cantidad);
    let falta = unidades;
    for (const [loteId, disponible] of porLote) {
      const n = Math.min(falta, disponible);
      if (n <= 0) continue;
      await moverExistencia(m, {
        productoId,
        ubicacionId: v.ubicacionId,
        cantidad: n,
        tipo: 'devolucion_cliente',
        usuarioId: u.id,
        referencia: `venta:${v.id}`,
        loteId,
      });
      falta -= n;
      if (!falta) break;
    }
    if (falta) throw new ConflictException(`No se pudo ubicar la devolución #${devolucionId} en el inventario`);
  }
}
