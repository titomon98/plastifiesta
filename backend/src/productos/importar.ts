import { EntityManager, In } from 'typeorm';
import { Categoria, Marca, Tamano, Ubicacion } from '../catalogos/catalogos.entities.js';
import { moverExistencia } from '../inventario/mover-existencia.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Presentacion, Producto } from './producto.entity.js';

/** Una fila del Excel = una presentación. Las filas con el mismo producto, marca y tamaño forman un producto. */
export interface FilaImportar {
  fila: number;
  producto?: string;
  marca?: string;
  tamano?: string;
  categoria?: string;
  unidadBase?: string;
  presentacion?: string;
  unidades?: string;
  codigo?: string;
  precioPublico?: string;
  precioMenudeo?: string;
  precioMayoreo?: string;
  /** Costo de compra de esta presentación (Q65 el paquete). */
  costo?: string;
  vencimiento?: string;
  /** Existencia contada, en esta presentación. */
  existencia?: string;
  ubicacion?: string;
}

const txt = (v?: string) => (v ?? '').trim();
const llave = (v?: string) => txt(v).toLowerCase();
/** "Q 1,250.50" -> 1250.5; vacío -> null; texto -> NaN. */
export const numero = (v?: string) => {
  const t = txt(v).replace(/^q\.?\s*/i, '').replace(/,/g, '');
  return t === '' ? null : Number(t);
};
const si = (v?: string) => ['si', 'sí', 's', 'x', '1', 'true', 'yes'].includes(llave(v));

/**
 * Valida todas las filas y, si no hay errores y `confirmar`, crea marcas, tamaños y categorías que falten,
 * los productos con sus presentaciones y la existencia inicial (movimiento "ajuste"). Todo o nada.
 */
export async function importarProductos(m: EntityManager, filas: FilaImportar[], confirmar: boolean, u: Usuario) {
  const errores: { fila: number; mensaje: string }[] = [];
  const error = (fila: number, mensaje: string) => errores.push({ fila, mensaje });

  const [marcas, tamanos, categorias, ubicaciones] = await Promise.all([
    m.find(Marca), m.find(Tamano), m.find(Categoria), m.find(Ubicacion, { where: { activo: true }, order: { id: 'ASC' } }),
  ]);
  const porNombre = <T extends { nombre: string }>(l: T[]) => new Map(l.map((x) => [llave(x.nombre), x]));
  const mMarcas = porNombre(marcas), mTamanos = porNombre(tamanos), mCategorias = porNombre(categorias), mUbicaciones = porNombre(ubicaciones);

  const codigos = filas.map((f) => txt(f.codigo)).filter(Boolean);
  const usados = new Set(codigos.length ? (await m.find(Presentacion, { where: { codigo: In(codigos) } })).map((p) => p.codigo) : []);
  const enArchivo = new Map<string, number>();

  // Agrupar por producto + marca + tamaño.
  const grupos = new Map<string, FilaImportar[]>();
  for (const f of filas) {
    if (!txt(f.producto)) {
      if (Object.entries(f).some(([k, v]) => k !== 'fila' && txt(v as string))) error(f.fila, 'Falta el nombre del producto');
      continue;
    }
    const k = [f.producto, f.marca, f.tamano].map(llave).join('|');
    grupos.set(k, [...(grupos.get(k) ?? []), f]);
  }

  const existentes = await m.find(Producto, { where: { nombre: In([...new Set(filas.map((f) => txt(f.producto)).filter(Boolean))]) } });
  const productos = [];
  for (const grupo of grupos.values()) {
    const p0 = grupo[0];
    const yaExiste = existentes.some(
      (e) => llave(e.nombre) === llave(p0.producto) && llave(e.marca?.nombre) === llave(p0.marca) && llave(e.tamano?.nombre) === llave(p0.tamano),
    );
    if (yaExiste) {
      grupo.forEach((f) => error(f.fila, `"${txt(p0.producto)}" ya existe en el sistema; edítelo en Productos`));
      continue;
    }
    const nombres = new Set<string>();
    const presentaciones = [];
    let costoBase: number | null = null;
    let existencia = 0;
    for (const f of grupo) {
      const unidades = numero(f.unidades) ?? 1;
      const publico = numero(f.precioPublico);
      const menudeo = numero(f.precioMenudeo) ?? publico;
      const mayoreo = numero(f.precioMayoreo) ?? menudeo;
      const costo = numero(f.costo);
      const cuenta = numero(f.existencia) ?? 0;
      const nombre = txt(f.presentacion) || (unidades === 1 ? txt(f.unidadBase) || 'Unidad' : '');
      const codigo = txt(f.codigo);
      if (!nombre) error(f.fila, 'Falta el nombre de la presentación');
      else if (nombres.has(llave(nombre))) error(f.fila, `La presentación "${nombre}" está repetida en este producto`);
      nombres.add(llave(nombre));
      if (!Number.isInteger(unidades) || unidades < 1) error(f.fila, 'Las unidades deben ser un número entero mayor que 0');
      if (publico == null || Number.isNaN(publico) || publico < 0) error(f.fila, 'Falta el precio público o no es un número');
      if ([menudeo, mayoreo].some((x) => x == null || Number.isNaN(x) || x < 0)) error(f.fila, 'Precio de menudeo o mayoreo inválido');
      if (costo != null && (Number.isNaN(costo) || costo < 0)) error(f.fila, 'El costo no es un número');
      if (!Number.isInteger(cuenta) || cuenta < 0) error(f.fila, 'La existencia debe ser un número entero');
      if (codigo) {
        if (codigo.length > 60) error(f.fila, 'Código de barras muy largo');
        if (usados.has(codigo)) error(f.fila, `El código ${codigo} ya lo tiene otra presentación`);
        if (enArchivo.has(codigo)) error(f.fila, `El código ${codigo} está repetido (fila ${enArchivo.get(codigo)})`);
        enArchivo.set(codigo, f.fila);
      }
      if (txt(f.ubicacion) && !mUbicaciones.has(llave(f.ubicacion))) error(f.fila, `No existe la ubicación "${txt(f.ubicacion)}"`);
      if (costoBase == null && costo != null && unidades > 0) costoBase = costo / unidades;
      if (Number.isInteger(unidades)) existencia += cuenta * unidades;
      presentaciones.push({
        nombre,
        unidades,
        codigo: codigo || null,
        precioUnidad: (publico ?? 0).toFixed(2),
        precioMenudeo: (menudeo ?? 0).toFixed(2),
        precioMayoreo: (mayoreo ?? 0).toFixed(2),
      });
    }
    productos.push({
      nombre: txt(p0.producto),
      marca: txt(grupo.find((f) => txt(f.marca))?.marca),
      tamano: txt(grupo.find((f) => txt(f.tamano))?.tamano),
      categoria: txt(grupo.find((f) => txt(f.categoria))?.categoria),
      unidadBase: txt(grupo.find((f) => txt(f.unidadBase))?.unidadBase) || 'unidad',
      tieneVencimiento: grupo.some((f) => si(f.vencimiento)),
      costo: (costoBase ?? 0).toFixed(6),
      ubicacion: mUbicaciones.get(llave(grupo.find((f) => txt(f.ubicacion))?.ubicacion)) ?? ubicaciones[0],
      existencia,
      presentaciones: presentaciones.sort((a, b) => a.unidades - b.unidades),
    });
  }

  const faltan = (lista: string[], mapa: Map<string, unknown>) => [...new Set(lista.filter((x) => x && !mapa.has(llave(x))).map(llave))].map((k) => lista.find((x) => llave(x) === k)!);
  const nuevos = {
    marcas: faltan(productos.map((p) => p.marca), mMarcas),
    tamanos: faltan(productos.map((p) => p.tamano), mTamanos),
    categorias: faltan(productos.map((p) => p.categoria), mCategorias),
  };
  if (productos.some((p) => p.existencia > 0) && !ubicaciones.length) error(0, 'Cree al menos una ubicación antes de importar existencias');
  const resumen = {
    productos: productos.length,
    presentaciones: productos.reduce((a, p) => a + p.presentaciones.length, 0),
    conExistencia: productos.filter((p) => p.existencia > 0).length,
    nuevos,
    errores: errores.sort((a, b) => a.fila - b.fila),
    importado: false,
  };
  if (!confirmar || errores.length) return resumen;

  const crear = async <T extends { id: number; nombre: string }>(entidad: new () => T, nombres: string[], mapa: Map<string, T>) => {
    for (const nombre of nombres) {
      const { identifiers } = await m.insert(entidad, { nombre } as never);
      mapa.set(llave(nombre), { id: identifiers[0].id, nombre } as T);
    }
  };
  await crear(Marca, nuevos.marcas, mMarcas);
  await crear(Tamano, nuevos.tamanos, mTamanos);
  await crear(Categoria, nuevos.categorias, mCategorias);
  for (const p of productos) {
    const { identifiers } = await m.insert(Producto, {
      nombre: p.nombre,
      marcaId: mMarcas.get(llave(p.marca))?.id ?? null,
      tamanoId: mTamanos.get(llave(p.tamano))?.id ?? null,
      categoriaId: mCategorias.get(llave(p.categoria))?.id ?? null,
      unidadBase: p.unidadBase,
      tieneVencimiento: p.tieneVencimiento,
      costo: p.costo,
    });
    const productoId: number = identifiers[0].id;
    await m.insert(Presentacion, p.presentaciones.map((x) => ({ ...x, productoId })));
    if (p.existencia > 0)
      await moverExistencia(m, { productoId, ubicacionId: p.ubicacion.id, cantidad: p.existencia, tipo: 'ajuste', usuarioId: u.id, referencia: 'Inventario inicial (importación)' });
  }
  return { ...resumen, importado: true };
}
