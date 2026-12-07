import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { codigoError } from '../common/bd.js';
import { aCentavos, aQuetzales } from '../common/dinero.js';
import { moverExistencia, revertirMovimientos } from '../inventario/mover-existencia.js';
import { cargarPresentaciones } from '../productos/cargar-presentaciones.js';
import { Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Compra, DetalleCompra } from './compras.entities.js';

export interface NuevaCompra {
  clave?: string;
  proveedorId: number;
  ubicacionId: number;
  numeroDocumento?: string;
  descripcion?: string;
  /** vencimiento (y lote, opcional) solo en productos con fecha de vencimiento. */
  detalles: { presentacionId: number; cantidad: number; costoUnitario?: string; vencimiento?: string; lote?: string }[];
}

export interface FiltroFechas {
  page: number;
  limit: number;
  desde?: string;
  hasta?: string;
}

/** Lo que ve quien no es administrador: la mercadería que entró, sin totales ni costos. */
function sinCostos(c: Compra) {
  const { total: _t, detalles, ...resto } = c;
  return { ...resto, detalles: detalles?.map(({ costoUnitario: _c, subtotal: _s, ...d }) => d) };
}

@Injectable()
export class ComprasService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async listar(f: FiltroFechas, u: Usuario) {
    const qb = this.ds
      .getRepository(Compra)
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.proveedor', 'pr')
      .leftJoinAndSelect('c.usuario', 'u')
      .leftJoinAndSelect('c.ubicacion', 'ub')
      .orderBy('c.id', 'DESC');
    if (f.desde) qb.andWhere("DATE(CONVERT_TZ(c.fecha, '+00:00', '-06:00')) >= :desde", { desde: f.desde });
    if (f.hasta) qb.andWhere("DATE(CONVERT_TZ(c.fecha, '+00:00', '-06:00')) <= :hasta", { hasta: f.hasta });
    const [data, total] = await qb.skip((f.page - 1) * f.limit).take(f.limit).getManyAndCount();
    return { data: u.rol === 'admin' ? data : data.map(sinCostos), total, page: f.page, limit: f.limit };
  }

  async obtener(id: number, u: Usuario) {
    const c = await this.ds.getRepository(Compra).findOne({
      where: { id },
      relations: { proveedor: true, usuario: true, ubicacion: true, detalles: { producto: true, presentacion: true } },
    });
    if (!c) throw new NotFoundException('Compra no encontrada');
    return u.rol === 'admin' ? c : sinCostos(c);
  }

  /**
   * Registra la compra por presentación ("2 fardos"), suma su equivalente en unidad base
   * (movimiento "compra") y actualiza el costo del producto por unidad base.
   * El encargado no ve ni escribe costos: se registra con el último costo del producto y el costo no cambia.
   */
  async crear(d: NuevaCompra, u: Usuario) {
    if (d.clave) {
      const previa = await this.ds.getRepository(Compra).findOneBy({ clave: d.clave });
      if (previa) return this.obtener(previa.id, u);
    }
    const conCosto = u.rol === 'admin';
    if (conCosto && d.detalles.some((x) => x.costoUnitario == null)) throw new BadRequestException('Falta el costo de compra');
    try {
      const id = await this.ds.transaction(async (m) => {
        const presentacion = await cargarPresentaciones(m, d.detalles.map((x) => x.presentacionId));
        const lineas = d.detalles.map((x) => {
          const pr = presentacion(x.presentacionId);
          if (pr.producto.tieneVencimiento && !x.vencimiento)
            throw new BadRequestException(`${pr.producto.nombre}: falta la fecha de vencimiento`);
          const costo = conCosto ? aCentavos(x.costoUnitario!) : Math.round(Number(pr.producto.costo) * pr.unidades * 100);
          const conFecha = pr.producto.tieneVencimiento;
          return { ...x, vencimiento: conFecha ? x.vencimiento : undefined, lote: conFecha ? x.lote : undefined, productoId: pr.productoId, unidades: pr.unidades * x.cantidad, costo, porUnidad: pr.unidades, sub: costo * x.cantidad };
        });
        const { identifiers } = await m.insert(Compra, {
          clave: d.clave ?? null,
          proveedorId: d.proveedorId,
          ubicacionId: d.ubicacionId,
          usuarioId: u.id,
          numeroDocumento: d.numeroDocumento ?? null,
          descripcion: d.descripcion ?? null,
          total: aQuetzales(lineas.reduce((a, l) => a + l.sub, 0)),
        });
        const compraId: number = identifiers[0].id;
        for (const l of lineas) {
          await m.insert(DetalleCompra, {
            compraId,
            productoId: l.productoId,
            presentacionId: l.presentacionId,
            cantidad: l.cantidad,
            unidades: l.unidades,
            vencimiento: l.vencimiento ?? null,
            lote: l.lote?.trim() || null,
            costoUnitario: aQuetzales(l.costo),
            subtotal: aQuetzales(l.sub),
          });
          // Costo por unidad base (fardo de Q525 / 25,000 = Q0.021000).
          if (conCosto) await m.update(Producto, { id: l.productoId }, { costo: (l.costo / 100 / l.porUnidad).toFixed(6) });
          await moverExistencia(m, {
            productoId: l.productoId,
            ubicacionId: d.ubicacionId,
            cantidad: l.unidades,
            tipo: 'compra',
            usuarioId: u.id,
            referencia: `compra:${compraId}`,
            lote: l.vencimiento ? { vencimiento: l.vencimiento, codigo: l.lote } : undefined,
          });
        }
        return compraId;
      });
      return this.obtener(id, u);
    } catch (e) {
      // Doble envío simultáneo con la misma clave: devolver la que ya quedó registrada.
      if (d.clave && codigoError(e) === 'ER_DUP_ENTRY') {
        const previa = await this.ds.getRepository(Compra).findOneBy({ clave: d.clave });
        if (previa) return this.obtener(previa.id, u);
      }
      throw e;
    }
  }

  /** Anula una sola vez: revierte las existencias. Falla si ya se vendió esa mercadería. */
  async anular(id: number, u: Usuario) {
    await this.ds.transaction(async (m) => {
      const r = await m.update(Compra, { id, estado: 'activa' }, { estado: 'anulada' });
      if (!r.affected) throw new ConflictException('La compra no existe o ya estaba anulada');
      // Sale de los mismos lotes en que entró; falla si ya se vendió esa mercadería.
      await revertirMovimientos(m, `compra:${id}`, 'compra', 'anulacion_compra', u.id);
    });
    return this.obtener(id, u);
  }
}
