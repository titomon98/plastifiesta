import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource } from 'typeorm';
import { codigoError } from '../common/bd.js';
import { aQuetzales } from '../common/dinero.js';
import { cargarPresentaciones } from '../productos/cargar-presentaciones.js';
import { TipoPrecio } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { precioLinea } from './precio.js';
import { Cotizacion, DetalleCotizacion } from './ventas.entities.js';

export interface NuevaCotizacion {
  clave?: string;
  clienteId?: number;
  nombreCliente?: string;
  telefono?: string;
  validaHasta: string;
  observaciones?: string;
  detalles: { presentacionId: number; cantidad: number; tipoPrecio: TipoPrecio; precioUnitario?: number }[];
}

export interface FiltroCotizaciones {
  page: number;
  limit: number;
  q?: string;
  estado?: string;
}

/** El administrador ve todas; los demás, solo las suyas (filtro en la consulta). */
const propias = (u: Usuario) => (u.rol === 'admin' ? {} : { usuarioId: u.id });

@Injectable()
export class CotizacionesService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async listar(f: FiltroCotizaciones, u: Usuario) {
    const qb = this.ds
      .getRepository(Cotizacion)
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.cliente', 'cl')
      .leftJoinAndSelect('c.usuario', 'u')
      .orderBy('c.id', 'DESC');
    if (u.rol !== 'admin') qb.andWhere('c.usuarioId = :uid', { uid: u.id });
    if (f.estado) qb.andWhere('c.estado = :estado', { estado: f.estado });
    if (f.q)
      qb.andWhere(
        new Brackets((w) => w.where('cl.nombre LIKE :q', { q: `%${f.q}%` }).orWhere('c.nombreCliente LIKE :q').orWhere('c.id = :id', { id: Number(f.q) || 0 })),
      );
    const [data, total] = await qb.skip((f.page - 1) * f.limit).take(f.limit).getManyAndCount();
    return { data, total, page: f.page, limit: f.limit };
  }

  async obtener(id: number, u: Usuario) {
    const c = await this.ds.getRepository(Cotizacion).findOne({
      where: { id, ...propias(u) },
      relations: { cliente: true, usuario: true, detalles: { producto: { marca: true, tamano: true }, presentacion: true } },
      order: { detalles: { id: 'ASC' } },
    });
    if (!c) throw new NotFoundException('Cotización no encontrada');
    return c;
  }

  /** Mismas reglas de precio que la venta. No toca inventario. */
  async crear(d: NuevaCotizacion, u: Usuario) {
    if (d.clave) {
      const previa = await this.ds.getRepository(Cotizacion).findOneBy({ clave: d.clave });
      if (previa) return this.obtener(previa.id, u);
    }
    try {
      const id = await this.ds.transaction(async (m) => {
        const presentacion = await cargarPresentaciones(m, d.detalles.map((x) => x.presentacionId));
        const lineas = d.detalles.map((x) => {
          const pr = presentacion(x.presentacionId);
          const { lista, precio } = precioLinea(pr, x.tipoPrecio, x.precioUnitario);
          return { ...x, productoId: pr.productoId, lista, precio, sub: precio * x.cantidad };
        });
        const { identifiers } = await m.insert(Cotizacion, {
          clave: d.clave ?? null,
          usuarioId: u.id,
          clienteId: d.clienteId ?? null,
          nombreCliente: d.clienteId ? null : d.nombreCliente?.trim() || null,
          telefono: d.telefono?.trim() || null,
          validaHasta: d.validaHasta,
          observaciones: d.observaciones?.trim() || null,
          total: aQuetzales(lineas.reduce((a, l) => a + l.sub, 0)),
        });
        const cotizacionId: number = identifiers[0].id;
        await m.insert(
          DetalleCotizacion,
          lineas.map((l) => ({
            cotizacionId,
            productoId: l.productoId,
            presentacionId: l.presentacionId,
            cantidad: l.cantidad,
            tipoPrecio: l.tipoPrecio,
            precioLista: aQuetzales(l.lista),
            precioUnitario: aQuetzales(l.precio),
            subtotal: aQuetzales(l.sub),
          })),
        );
        return cotizacionId;
      });
      return this.obtener(id, u);
    } catch (e) {
      if (d.clave && codigoError(e) === 'ER_DUP_ENTRY') {
        const previa = await this.ds.getRepository(Cotizacion).findOneBy({ clave: d.clave });
        if (previa) return this.obtener(previa.id, u);
      }
      throw e;
    }
  }

  /** Solo una pendiente; el vendedor anula las suyas (no afecta inventario ni dinero). */
  async anular(id: number, u: Usuario) {
    const r = await this.ds.getRepository(Cotizacion).update({ id, estado: 'pendiente', ...propias(u) }, { estado: 'anulada' });
    if (!r.affected) throw new ConflictException('La cotización no existe, no es suya o ya no está pendiente');
    return this.obtener(id, u);
  }
}
