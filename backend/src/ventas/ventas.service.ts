import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Cliente } from '../catalogos/catalogos.entities.js';
import { codigoError } from '../common/bd.js';
import { aQuetzales } from '../common/dinero.js';
import { moverExistencia } from '../inventario/mover-existencia.js';
import { cargarPresentaciones } from '../productos/cargar-presentaciones.js';
import { TipoPrecio } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { precioLinea } from './precio.js';
import { Cotizacion, DetalleVenta, Venta } from './ventas.entities.js';

export interface NuevaVenta {
  clave?: string;
  ubicacionId: number;
  clienteId?: number;
  nit?: string;
  observaciones?: string;
  /** Cotización que se convierte en esta venta (una sola vez). */
  cotizacionId?: number;
  detalles: { presentacionId: number; cantidad: number; tipoPrecio: TipoPrecio; precioUnitario?: number }[];
}

export interface FiltroVentas {
  page: number;
  limit: number;
  desde?: string;
  hasta?: string;
  usuarioId?: number;
}

@Injectable()
export class VentasService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** El vendedor solo ve sus propias ventas (filtro en la consulta, no después). */
  async listar(f: FiltroVentas, u: Usuario) {
    const qb = this.ds
      .getRepository(Venta)
      .createQueryBuilder('v')
      .leftJoinAndSelect('v.cliente', 'c')
      .leftJoinAndSelect('v.usuario', 'u')
      .leftJoinAndSelect('v.ubicacion', 'ub')
      .orderBy('v.id', 'DESC');
    const usuarioId = u.rol === 'admin' ? f.usuarioId : u.id;
    if (usuarioId) qb.andWhere('v.usuarioId = :usuarioId', { usuarioId });
    if (f.desde) qb.andWhere("DATE(CONVERT_TZ(v.fecha, '+00:00', '-06:00')) >= :desde", { desde: f.desde });
    if (f.hasta) qb.andWhere("DATE(CONVERT_TZ(v.fecha, '+00:00', '-06:00')) <= :hasta", { hasta: f.hasta });
    const [data, total] = await qb.skip((f.page - 1) * f.limit).take(f.limit).getManyAndCount();
    return { data, total, page: f.page, limit: f.limit };
  }

  async obtener(id: number, u: Usuario) {
    const where = u.rol === 'admin' ? { id } : { id, usuarioId: u.id };
    const v = await this.ds.getRepository(Venta).findOne({
      where,
      relations: { cliente: true, usuario: true, ubicacion: true, detalles: { producto: true, presentacion: true } },
    });
    if (!v) throw new NotFoundException('Venta no encontrada');
    return v;
  }

  /**
   * El precio de lista sale de la presentación según el nivel que eligió el vendedor. El vendedor puede ajustarlo,
   * pero nunca por debajo del precio mayorista (se valida aquí, no solo en el navegador).
   * Descuenta existencias en la misma transacción; si falta mercadería, no se registra nada.
   */
  async crear(d: NuevaVenta, u: Usuario) {
    if (d.clave) {
      const previa = await this.ds.getRepository(Venta).findOneBy({ clave: d.clave });
      if (previa) return this.obtener(previa.id, u);
    }
    try {
      const id = await this.ds.transaction(async (m) => {
        const presentacion = await cargarPresentaciones(m, d.detalles.map((x) => x.presentacionId));
        const lineas = d.detalles.map((x) => {
          const pr = presentacion(x.presentacionId);
          const { lista, precio } = precioLinea(pr, x.tipoPrecio, x.precioUnitario);
          return {
            ...x,
            productoId: pr.productoId,
            unidades: pr.unidades * x.cantidad,
            lista,
            precio,
            costo: (Number(pr.producto.costo) * pr.unidades).toFixed(6),
            sub: precio * x.cantidad,
          };
        });

        let nit = d.nit?.trim() || 'CF';
        if (d.clienteId && !d.nit) nit = (await m.findOneByOrFail(Cliente, { id: d.clienteId })).nit;

        const { identifiers } = await m.insert(Venta, {
          clave: d.clave ?? null,
          clienteId: d.clienteId ?? null,
          nit,
          usuarioId: u.id,
          ubicacionId: d.ubicacionId,
          observaciones: d.observaciones ?? null,
          cotizacionId: d.cotizacionId ?? null,
          total: aQuetzales(lineas.reduce((a, l) => a + l.sub, 0)),
        });
        const ventaId: number = identifiers[0].id;
        if (d.cotizacionId) {
          // Solo una vez, solo si sigue pendiente; el vendedor solo convierte las suyas.
          const r = await m.update(
            Cotizacion,
            { id: d.cotizacionId, estado: 'pendiente', ...(u.rol === 'admin' ? {} : { usuarioId: u.id }) },
            { estado: 'convertida', ventaId },
          );
          if (!r.affected) throw new ConflictException('La cotización ya se convirtió en venta, se anuló o no es suya');
        }
        for (const l of lineas) {
          await m.insert(DetalleVenta, {
            ventaId,
            productoId: l.productoId,
            presentacionId: l.presentacionId,
            cantidad: l.cantidad,
            unidades: l.unidades,
            tipoPrecio: l.tipoPrecio,
            precioLista: aQuetzales(l.lista),
            precioUnitario: aQuetzales(l.precio),
            costoUnitario: l.costo,
            subtotal: aQuetzales(l.sub),
          });
          await moverExistencia(m, {
            productoId: l.productoId,
            ubicacionId: d.ubicacionId,
            cantidad: -l.unidades,
            tipo: 'venta',
            usuarioId: u.id,
            referencia: `venta:${ventaId}`,
          });
        }
        return ventaId;
      });
      return this.obtener(id, u);
    } catch (e) {
      if (d.clave && codigoError(e) === 'ER_DUP_ENTRY') {
        const previa = await this.ds.getRepository(Venta).findOneBy({ clave: d.clave });
        if (previa) return this.obtener(previa.id, u);
      }
      throw e;
    }
  }

  /** Anula una sola vez y regresa la mercadería a la ubicación de origen. */
  async anular(id: number, u: Usuario) {
    await this.ds.transaction(async (m) => {
      const r = await m.update(Venta, { id, estado: 'activa' }, { estado: 'anulada' });
      if (!r.affected) throw new ConflictException('La venta no existe o ya estaba anulada');
      const venta = await m.findOneOrFail(Venta, { where: { id }, relations: { detalles: true } });
      for (const det of venta.detalles) {
        await moverExistencia(m, {
          productoId: det.productoId,
          ubicacionId: venta.ubicacionId,
          cantidad: det.unidades,
          tipo: 'anulacion_venta',
          usuarioId: u.id,
          referencia: `venta:${id}`,
        });
      }
    });
    return this.obtener(id, u);
  }
}
