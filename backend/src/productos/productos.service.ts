import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ListaQuery, paginar } from '../common/bd.js';
import { eanInterno } from '../common/ean.js';
import { FilaImportar, importarProductos } from './importar.js';
import { Presentacion, Producto } from './producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import type { DatosProducto } from './productos.controller.js';

@Injectable()
export class ProductosService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Producto con sus presentaciones activas (de la más chica a la más grande). conCosto solo para administrador. */
  private base(conCosto: boolean, m: EntityManager = this.ds.manager) {
    const qb = m
      .createQueryBuilder(Producto, 'p')
      .leftJoinAndSelect('p.categoria', 'c')
      .leftJoinAndSelect('p.marca', 'm')
      .leftJoinAndSelect('p.tamano', 't')
      .leftJoinAndSelect('p.presentaciones', 'pr', 'pr.activo = 1')
      .addOrderBy('pr.unidades');
    if (conCosto) qb.addSelect('p.costo');
    return qb;
  }

  async listar(q: ListaQuery, conCosto: boolean) {
    const qb = this.base(conCosto).where('p.activo = :a', { a: q.activo ?? true }).orderBy('p.nombre').addOrderBy('pr.unidades');
    if (q.q)
      qb.andWhere(
        `(p.nombre LIKE :q OR m.nombre LIKE :q OR t.nombre LIKE :q
          OR EXISTS (SELECT 1 FROM presentaciones x WHERE x.producto_id = p.id AND x.codigo = :c))`,
        { q: `%${q.q}%`, c: q.q },
      );
    const { skip, take } = paginar(q);
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return { data, total, page: q.page, limit: q.limit };
  }

  /**
   * Búsqueda para venta, compra y traslado (y el lector de código de barras): devuelve presentaciones.
   * Código exacto primero; si no hay, por nombre, marca, tamaño o presentación. Incluye la existencia
   * del producto en la ubicación (unidad base).
   */
  async buscar(texto: string, ubicacionId?: number, ids?: number[]) {
    const qb = this.ds
      .createQueryBuilder(Presentacion, 'pr')
      .innerJoinAndSelect('pr.producto', 'p')
      .leftJoinAndSelect('p.marca', 'm')
      .leftJoinAndSelect('p.tamano', 't')
      .leftJoin('existencias', 'e', 'e.producto_id = p.id AND e.ubicacion_id = :u', { u: ubicacionId ?? 0 })
      .addSelect('COALESCE(e.cantidad, 0)', 'existencia')
      .where('pr.activo = 1 AND p.activo = 1')
      .orderBy('p.nombre')
      .addOrderBy('p.id')
      .addOrderBy('pr.unidades')
      .limit(30);
    // Presentaciones conocidas (al convertir una cotización en venta), con su existencia en la ubicación.
    const exacto = await (ids?.length ? qb.clone().andWhere('pr.id IN (:...ids)', { ids }) : qb.clone().andWhere('pr.codigo = :c', { c: texto })).getRawAndEntities();
    const r = exacto.entities.length || ids?.length
      ? exacto
      : await qb
          .andWhere('(p.nombre LIKE :q OR m.nombre LIKE :q OR t.nombre LIKE :q OR pr.nombre LIKE :q)', { q: `%${texto}%` })
          .getRawAndEntities();
    return r.entities.map((pr) =>
      Object.assign(pr, { existencia: Number(r.raw.find((x) => x.pr_id === pr.id)?.existencia ?? 0) }),
    );
  }

  async codigoNuevo() {
    for (;;) {
      const codigo = eanInterno();
      if (!(await this.ds.getRepository(Presentacion).existsBy({ codigo }))) return { codigo };
    }
  }

  /** Solo validar corre fuera de transacción; importar, en una sola (todo o nada). */
  importar(filas: FilaImportar[], confirmar: boolean, u: Usuario) {
    return confirmar ? this.ds.transaction((m) => importarProductos(m, filas, true, u)) : importarProductos(this.ds.manager, filas, false, u);
  }

  async obtener(id: number, conCosto: boolean, m?: EntityManager) {
    const p = await this.base(conCosto, m).where('p.id = :id', { id }).getOne();
    if (!p) throw new NotFoundException('Producto no encontrado');
    return p;
  }

  async crear(d: DatosProducto) {
    const id = await this.ds.transaction(async (m) => {
      const { presentaciones, ...producto } = d;
      const { identifiers } = await m.insert(Producto, producto);
      await this.guardarPresentaciones(m, identifiers[0].id, presentaciones ?? []);
      return identifiers[0].id as number;
    });
    return this.obtener(id, true);
  }

  async actualizar(id: number, d: DatosProducto) {
    await this.ds.transaction(async (m) => {
      const { presentaciones, ...producto } = d;
      if (!(await m.existsBy(Producto, { id }))) throw new NotFoundException('Producto no encontrado');
      if (Object.keys(producto).length) await m.update(Producto, { id }, producto);
      if (presentaciones) await this.guardarPresentaciones(m, id, presentaciones);
    });
    return this.obtener(id, true);
  }

  /**
   * Deja las presentaciones del producto como vienen: actualiza las que traen id, crea las nuevas
   * y desactiva las que ya no vienen (pueden tener ventas, así que no se borran; se libera su código).
   */
  private async guardarPresentaciones(m: EntityManager, productoId: number, lista: NonNullable<DatosProducto['presentaciones']>) {
    if (!lista.length) throw new BadRequestException('El producto necesita al menos una presentación');
    const nombres = lista.map((x) => x.nombre.trim().toLowerCase());
    if (new Set(nombres).size !== nombres.length) throw new BadRequestException('Hay presentaciones con el mismo nombre');

    const actuales = await m.findBy(Presentacion, { productoId });
    const ids = new Set(actuales.map((x) => x.id));
    const quedan = new Set(lista.filter((x) => x.id).map((x) => x.id));
    for (const x of lista) if (x.id && !ids.has(x.id)) throw new BadRequestException('Presentación de otro producto');

    // Primero se liberan códigos de las que salen, para poder reasignarlos a otra presentación.
    for (const a of actuales.filter((x) => !quedan.has(x.id)))
      await m.update(Presentacion, { id: a.id }, { activo: false, codigo: null });
    for (const { id, ...x } of lista) {
      const datos = { ...x, nombre: x.nombre.trim(), codigo: x.codigo?.trim() || null };
      if (id) await m.update(Presentacion, { id }, { ...datos, activo: true });
      else await m.insert(Presentacion, { ...datos, productoId });
    }
  }

  async activo(id: number, activo: boolean) {
    const r = await this.ds.getRepository(Producto).update({ id }, { activo });
    if (!r.affected) throw new NotFoundException('Producto no encontrado');
  }
}
