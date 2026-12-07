import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { Cliente } from '../catalogos/catalogos.entities.js';
import { codigoError } from '../common/bd.js';
import { aCentavos, aQuetzales, hoyGT } from '../common/dinero.js';
import { moverExistencia, revertirMovimientos } from '../inventario/mover-existencia.js';
import { cargarPresentaciones } from '../productos/cargar-presentaciones.js';
import { TipoPrecio } from '../productos/producto.entity.js';
import { cajaAbierta } from '../caja/caja.service.js';
import { Devolucion } from '../devoluciones/devolucion.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { precioLinea } from './precio.js';
import { Abono, Cotizacion, DetalleVenta, Venta } from './ventas.entities.js';

export interface NuevaVenta {
  clave?: string;
  ubicacionId: number;
  clienteId?: number;
  nit?: string;
  observaciones?: string;
  /** Cotización que se convierte en esta venta (una sola vez). */
  cotizacionId?: number;
  tipoPago?: 'contado' | 'credito';
  /** Contado: efectivo (por defecto) o transferencia. */
  metodoPago?: 'efectivo' | 'transferencia';
  referenciaPago?: string;
  /** Crédito: fecha acordada de pago (aaaa-mm-dd). */
  fechaPago?: string;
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
      relations: { cliente: true, usuario: true, ubicacion: true, detalles: { producto: true, presentacion: true }, abonos: { usuario: true } },
      order: { abonos: { id: 'ASC' } },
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
        const total = lineas.reduce((a, l) => a + l.sub, 0);
        const credito = d.tipoPago === 'credito';
        const caja = await cajaAbierta(m, u, 'vender');
        if (credito) await this.validarCredito(m, d, total);

        const { identifiers } = await m.insert(Venta, {
          clave: d.clave ?? null,
          clienteId: d.clienteId ?? null,
          nit,
          usuarioId: u.id,
          ubicacionId: d.ubicacionId,
          observaciones: d.observaciones ?? null,
          cotizacionId: d.cotizacionId ?? null,
          total: aQuetzales(total),
          tipoPago: credito ? 'credito' : 'contado',
          fechaPago: credito ? d.fechaPago : null,
          saldo: aQuetzales(credito ? total : 0),
          cajaId: caja.id,
          metodoPago: credito ? null : (d.metodoPago ?? 'efectivo'),
          referenciaPago: credito ? null : d.referenciaPago?.trim() || null,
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

  /**
   * Crédito: cliente registrado, fecha acordada desde hoy y, si tiene límite, que lo que ya debe más esta venta no lo pase.
   * Bloquea la fila del cliente para que dos ventas simultáneas no se salten el límite.
   */
  private async validarCredito(m: EntityManager, d: NuevaVenta, total: number) {
    if (!d.clienteId) throw new BadRequestException('Para vender al crédito elija un cliente registrado');
    if (!d.fechaPago) throw new BadRequestException('Falta la fecha acordada de pago');
    if (d.fechaPago < hoyGT()) throw new BadRequestException('La fecha de pago no puede ser anterior a hoy');
    const cliente = await m.findOne(Cliente, { where: { id: d.clienteId }, lock: { mode: 'pessimistic_write' } });
    if (!cliente?.activo) throw new BadRequestException('Cliente no encontrado o inactivo');
    if (cliente.limiteCredito == null) return;
    const { debe } = await m
      .createQueryBuilder(Venta, 'v')
      .select('COALESCE(SUM(v.saldo), 0)', 'debe')
      .where("v.clienteId = :c AND v.estado = 'activa' AND v.tipoPago = 'credito'", { c: d.clienteId })
      .getRawOne();
    const disponible = aCentavos(cliente.limiteCredito) - aCentavos(debe);
    if (total > disponible)
      throw new BadRequestException(
        `${cliente.nombre} excede su límite de crédito (Q ${cliente.limiteCredito}). Debe Q ${aQuetzales(aCentavos(debe))}; disponible Q ${aQuetzales(Math.max(disponible, 0))}`,
      );
  }

  /** Anula una sola vez y regresa la mercadería a la ubicación de origen. Al crédito, solo si no tiene abonos activos. */
  async anular(id: number, u: Usuario) {
    await this.ds.transaction(async (m) => {
      // El update bloquea la venta primero: un abono simultáneo espera y luego la ve anulada.
      const r = await m.update(Venta, { id, estado: 'activa' }, { estado: 'anulada', saldo: '0.00' });
      if (!r.affected) throw new ConflictException('La venta no existe o ya estaba anulada');
      if (await m.existsBy(Abono, { ventaId: id, estado: 'activo' }))
        throw new ConflictException('La venta tiene abonos: anule primero los abonos');
      if (await m.existsBy(Devolucion, { ventaId: id }))
        throw new ConflictException('La venta tiene devoluciones: ya no se puede anular');
      // Cada parte regresa al lote de donde salió.
      await revertirMovimientos(m, `venta:${id}`, 'venta', 'anulacion_venta', u.id);
    });
    return this.obtener(id, u);
  }
}
