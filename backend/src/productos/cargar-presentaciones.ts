import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Presentacion } from './producto.entity.js';

/**
 * Presentaciones activas (de productos activos) por id, con su producto y el costo del producto.
 * Lo usan venta, compra y traslado dentro de su transacción. Falla si alguna no existe o está inactiva.
 */
export async function cargarPresentaciones(m: EntityManager, ids: number[]) {
  const lista = await m
    .createQueryBuilder(Presentacion, 'pr')
    .innerJoinAndSelect('pr.producto', 'p')
    .addSelect('p.costo')
    .where({ id: In([...new Set(ids)]), activo: true })
    .andWhere('p.activo = 1')
    .getMany();
  const porId = new Map(lista.map((x) => [x.id, x]));
  return (id: number) => {
    const pr = porId.get(id);
    if (!pr) throw new BadRequestException(`La presentación ${id} no existe o está inactiva`);
    return pr;
  };
}
