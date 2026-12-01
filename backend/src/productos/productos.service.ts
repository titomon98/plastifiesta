import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ListaQuery, paginar } from '../common/bd.js';
import { Producto } from './producto.entity.js';

@Injectable()
export class ProductosService {
  constructor(@InjectRepository(Producto) private readonly repo: Repository<Producto>) {}

  /** conCosto solo para administrador. */
  private base(conCosto: boolean) {
    const qb = this.repo.createQueryBuilder('p').leftJoinAndSelect('p.categoria', 'c');
    if (conCosto) qb.addSelect('p.costo');
    return qb;
  }

  async listar(q: ListaQuery, conCosto: boolean) {
    const qb = this.base(conCosto).where('p.activo = :a', { a: q.activo ?? true }).orderBy('p.nombre');
    if (q.q) qb.andWhere('(p.nombre LIKE :q OR p.marca LIKE :q OR p.codigo = :c)', { q: `%${q.q}%`, c: q.q });
    const { skip, take } = paginar(q);
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return { data, total, page: q.page, limit: q.limit };
  }

  /**
   * Búsqueda para la pantalla de venta / lector de código de barras:
   * coincidencia exacta de código primero; si no hay, por nombre o marca. Incluye existencia en la ubicación.
   */
  async buscar(texto: string, ubicacionId?: number) {
    const qb = this.base(false)
      .leftJoin('existencias', 'e', 'e.producto_id = p.id AND e.ubicacion_id = :u', { u: ubicacionId ?? 0 })
      .addSelect('COALESCE(e.cantidad, 0)', 'existencia')
      .where('p.activo = 1')
      .orderBy('p.nombre')
      .limit(20);
    const exacto = await qb.clone().andWhere('p.codigo = :c', { c: texto }).getRawAndEntities();
    const r = exacto.entities.length
      ? exacto
      : await qb.andWhere('(p.nombre LIKE :q OR p.marca LIKE :q)', { q: `%${texto}%` }).getRawAndEntities();
    return r.entities.map((p) => ({
      ...p,
      existencia: Number(r.raw.find((x) => x.p_id === p.id)?.existencia ?? 0),
    }));
  }

  async obtener(id: number, conCosto: boolean) {
    const p = await this.base(conCosto).where('p.id = :id', { id }).getOne();
    if (!p) throw new NotFoundException('Producto no encontrado');
    return p;
  }

  async crear(d: Partial<Producto>) {
    const { identifiers } = await this.repo.insert(d);
    return this.obtener(identifiers[0].id, true);
  }

  async actualizar(id: number, d: Partial<Producto>) {
    const r = await this.repo.update({ id }, d);
    if (!r.affected) throw new NotFoundException('Producto no encontrado');
    return this.obtener(id, true);
  }

  async activo(id: number, activo: boolean) {
    const r = await this.repo.update({ id }, { activo });
    if (!r.affected) throw new NotFoundException('Producto no encontrado');
  }
}
