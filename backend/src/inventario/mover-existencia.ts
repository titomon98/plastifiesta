import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Producto } from '../productos/producto.entity.js';
import { Existencia, Movimiento, TipoMovimiento } from './inventario.entities.js';

export interface DatosMovimiento {
  productoId: number;
  ubicacionId: number;
  /** Positivo entra, negativo sale (unidad base). */
  cantidad: number;
  tipo: TipoMovimiento;
  usuarioId: number;
  referencia?: string;
}

/**
 * Único punto por donde cambian las existencias. Llamar SIEMPRE dentro de una transacción
 * (dataSource.transaction) junto con el documento que lo origina (venta, compra, traslado...).
 * Una salida nunca deja la existencia en negativo: falla y la transacción completa se revierte.
 */
export async function moverExistencia(m: EntityManager, d: DatosMovimiento) {
  if (!Number.isInteger(d.cantidad) || d.cantidad === 0) throw new BadRequestException('Cantidad inválida');

  if (d.cantidad > 0) {
    await m.query(
      'INSERT INTO existencias (producto_id, ubicacion_id, cantidad) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE cantidad = cantidad + ?',
      [d.productoId, d.ubicacionId, d.cantidad, d.cantidad],
    );
  } else {
    const sale = -d.cantidad;
    const r = await m
      .createQueryBuilder()
      .update(Existencia)
      .set({ cantidad: () => `cantidad - ${sale}` })
      .where('productoId = :p AND ubicacionId = :u AND cantidad >= :sale', {
        p: d.productoId,
        u: d.ubicacionId,
        sale,
      })
      .execute();
    if (!r.affected) {
      const prod = await m.findOneBy(Producto, { id: d.productoId });
      throw new BadRequestException(`Existencia insuficiente de "${prod?.nombre ?? d.productoId}" en la ubicación`);
    }
  }
  await m.insert(Movimiento, d);
}
