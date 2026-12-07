import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Lote } from '../inventario/inventario.entities.js';
import { moverExistencia } from '../inventario/mover-existencia.js';
import { cargarPresentaciones } from '../productos/cargar-presentaciones.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { DetalleTraslado, Traslado } from './traslados.entities.js';

export interface NuevoTraslado {
  origenId: number;
  destinoId: number;
  descripcion?: string;
  detalles: { presentacionId: number; cantidad: number }[];
}

@Injectable()
export class TrasladosService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async listar(page: number, limit: number) {
    const [data, total] = await this.ds.getRepository(Traslado).findAndCount({
      relations: { origen: true, destino: true, usuario: true },
      order: { id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit };
  }

  async obtener(id: number) {
    const t = await this.ds.getRepository(Traslado).findOne({
      where: { id },
      relations: { origen: true, destino: true, usuario: true, recibidoPor: true, detalles: { producto: true, presentacion: true } },
    });
    if (!t) throw new NotFoundException('Traslado no encontrado');
    return t;
  }

  async crear(d: NuevoTraslado, u: Usuario) {
    if (d.origenId === d.destinoId) throw new BadRequestException('Origen y destino deben ser distintos');
    const id = await this.ds.transaction(async (m) => {
      const { identifiers } = await m.insert(Traslado, {
        origenId: d.origenId,
        destinoId: d.destinoId,
        usuarioId: u.id,
        descripcion: d.descripcion ?? null,
      });
      const trasladoId: number = identifiers[0].id;
      const presentacion = await cargarPresentaciones(m, d.detalles.map((x) => x.presentacionId));
      await m.insert(
        DetalleTraslado,
        d.detalles.map((x) => {
          const pr = presentacion(x.presentacionId);
          return { ...x, trasladoId, productoId: pr.productoId, unidadesPorPresentacion: pr.unidades };
        }),
      );
      return trasladoId;
    });
    return this.obtener(id);
  }

  /**
   * Recibe el traslado una sola vez. Sin "recibidos" se asume completo;
   * si llegó menos, solo se mueve lo recibido (lo demás queda en el origen).
   */
  async recibir(id: number, recibidos: { detalleId: number; cantidad: number }[] | undefined, u: Usuario) {
    await this.ds.transaction(async (m) => {
      const r = await m.update(
        Traslado,
        { id, estado: 'pendiente' },
        { estado: 'recibido', recibidoPorId: u.id, fechaRecibido: new Date() },
      );
      if (!r.affected) throw new ConflictException('El traslado no existe o ya no está pendiente');
      const t = await m.findOneOrFail(Traslado, { where: { id }, relations: { detalles: true } });
      for (const det of t.detalles) {
        const llego = recibidos?.find((x) => x.detalleId === det.id)?.cantidad ?? det.cantidad;
        if (llego < 0 || llego > det.cantidad) throw new BadRequestException('Cantidad recibida inválida');
        await m.update(DetalleTraslado, { id: det.id }, { cantidadRecibida: llego });
        if (llego === 0) continue;
        const unidades = llego * det.unidadesPorPresentacion;
        const base = { productoId: det.productoId, usuarioId: u.id, referencia: `traslado:${id}` };
        // Lo que sale de cada lote entra al destino con la misma fecha de vencimiento.
        const partes = await moverExistencia(m, { ...base, ubicacionId: t.origenId, cantidad: -unidades, tipo: 'traslado_salida' });
        for (const p of partes) {
          const lote = p.loteId ? await m.findOneByOrFail(Lote, { id: p.loteId }) : null;
          await moverExistencia(m, {
            ...base,
            ubicacionId: t.destinoId,
            cantidad: -p.cantidad,
            tipo: 'traslado_entrada',
            lote: lote ? { vencimiento: lote.vencimiento, codigo: lote.codigo } : undefined,
          });
        }
      }
    });
    return this.obtener(id);
  }

  async anular(id: number) {
    const r = await this.ds.getRepository(Traslado).update({ id, estado: 'pendiente' }, { estado: 'anulado' });
    if (!r.affected) throw new ConflictException('Solo se puede anular un traslado pendiente');
    return this.obtener(id);
  }
}
