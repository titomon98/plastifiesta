import { BadRequestException } from '@nestjs/common';
import { EntityManager, MoreThan } from 'typeorm';
import { Producto } from '../productos/producto.entity.js';
import { Existencia, Lote, Movimiento, TipoMovimiento } from './inventario.entities.js';

export interface DatosMovimiento {
  productoId: number;
  ubicacionId: number;
  /** Positivo entra, negativo sale (unidad base). */
  cantidad: number;
  tipo: TipoMovimiento;
  usuarioId: number;
  referencia?: string;
  /** Entrada a un lote con esta fecha (compra, traslado): se crea o se suma al que ya existe. */
  lote?: { vencimiento: string; codigo?: string };
  /**
   * Este lote exacto (anulaciones y bajas); null = la parte sin fecha.
   * Sin indicarlo, la salida es automática: primero lo sin fecha y luego lo que vence antes.
   */
  loteId?: number | null;
}

/** De qué lote salió o entró cada parte (cantidad con signo). */
export interface Porcion {
  loteId: number | null;
  cantidad: number;
}

/**
 * Único punto por donde cambian las existencias. Llamar SIEMPRE dentro de una transacción
 * (dataSource.transaction) junto con el documento que lo origina (venta, compra, traslado...).
 * Una salida nunca deja la existencia (ni un lote) en negativo: falla y la transacción completa se revierte.
 * Deja un movimiento por cada lote que toca.
 */
export async function moverExistencia(m: EntityManager, d: DatosMovimiento): Promise<Porcion[]> {
  if (!Number.isInteger(d.cantidad) || d.cantidad === 0) throw new BadRequestException('Cantidad inválida');
  const mov = { tipo: d.tipo, productoId: d.productoId, ubicacionId: d.ubicacionId, usuarioId: d.usuarioId, referencia: d.referencia };

  if (d.cantidad > 0) {
    await m.query(
      'INSERT INTO existencias (producto_id, ubicacion_id, cantidad) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE cantidad = cantidad + ?',
      [d.productoId, d.ubicacionId, d.cantidad, d.cantidad],
    );
    let loteId = d.loteId ?? null;
    if (d.lote) loteId = await entrarALote(m, d.productoId, d.ubicacionId, d.lote, d.cantidad);
    else if (loteId) {
      const r = await m.increment(Lote, { id: loteId, productoId: d.productoId, ubicacionId: d.ubicacionId }, 'cantidad', d.cantidad);
      if (!r.affected) throw new BadRequestException('Lote de otro producto o ubicación');
    }
    await m.insert(Movimiento, { ...mov, cantidad: d.cantidad, loteId });
    return [{ loteId, cantidad: d.cantidad }];
  }

  const sale = -d.cantidad;
  const ex = await m.findOne(Existencia, { where: { productoId: d.productoId, ubicacionId: d.ubicacionId }, lock: { mode: 'pessimistic_write' } });
  if (!ex || ex.cantidad < sale) {
    const prod = await m.findOneBy(Producto, { id: d.productoId });
    throw new BadRequestException(`Existencia insuficiente de "${prod?.nombre ?? d.productoId}" en la ubicación`);
  }
  const lotes = await m.find(Lote, {
    where: { productoId: d.productoId, ubicacionId: d.ubicacionId, cantidad: MoreThan(0) },
    order: { vencimiento: 'ASC', id: 'ASC' },
    lock: { mode: 'pessimistic_write' },
  });
  const sinFecha = ex.cantidad - lotes.reduce((a, l) => a + l.cantidad, 0);
  const porciones = repartirSalida(sale, sinFecha, lotes, d.loteId);

  await m.decrement(Existencia, { id: ex.id }, 'cantidad', sale);
  for (const p of porciones) {
    if (p.loteId) await m.decrement(Lote, { id: p.loteId }, 'cantidad', p.cantidad);
    await m.insert(Movimiento, { ...mov, cantidad: -p.cantidad, loteId: p.loteId });
  }
  return porciones.map((p) => ({ ...p, cantidad: -p.cantidad }));
}

/**
 * Qué parte de una salida sale de dónde (cantidades positivas). Con loteId, todo de ese lote (null = sin fecha).
 * Automático: primero lo sin fecha (es la mercadería de antes del sistema) y luego lo que vence antes,
 * aunque ya esté vencido: el aviso de vencimiento es informativo.
 */
export function repartirSalida(sale: number, sinFecha: number, lotes: { id: number; cantidad: number }[], loteId?: number | null): Porcion[] {
  if (loteId !== undefined) {
    const disponible = loteId === null ? sinFecha : (lotes.find((l) => l.id === loteId)?.cantidad ?? 0);
    if (disponible < sale)
      throw new BadRequestException(loteId === null ? 'No hay esa cantidad sin fecha de vencimiento' : 'El lote ya no tiene esa cantidad');
    return [{ loteId, cantidad: sale }];
  }
  const porciones: Porcion[] = [];
  let falta = sale;
  for (const [id, disponible] of [[null, sinFecha] as const, ...lotes.map((l) => [l.id, l.cantidad] as const)]) {
    const n = Math.min(falta, disponible);
    if (n > 0) porciones.push({ loteId: id, cantidad: n });
    falta -= n;
    if (!falta) break;
  }
  return porciones;
}

async function entrarALote(m: EntityManager, productoId: number, ubicacionId: number, lote: { vencimiento: string; codigo?: string }, cantidad: number) {
  const codigo = lote.codigo?.trim() ?? '';
  await m.query(
    'INSERT INTO lotes (producto_id, ubicacion_id, vencimiento, codigo, cantidad) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE cantidad = cantidad + ?',
    [productoId, ubicacionId, lote.vencimiento, codigo, cantidad, cantidad],
  );
  const l = await m.findOneByOrFail(Lote, { productoId, ubicacionId, vencimiento: lote.vencimiento, codigo });
  return l.id;
}

/** Deshace los movimientos de un documento (anular venta o compra): cada parte regresa a su mismo lote. */
export async function revertirMovimientos(m: EntityManager, referencia: string, tipo: TipoMovimiento, nuevoTipo: TipoMovimiento, usuarioId: number) {
  const movs = await m.find(Movimiento, { where: { referencia, tipo }, order: { id: 'ASC' } });
  for (const x of movs)
    await moverExistencia(m, { productoId: x.productoId, ubicacionId: x.ubicacionId, cantidad: -x.cantidad, tipo: nuevoTipo, usuarioId, referencia, loteId: x.loteId });
}
