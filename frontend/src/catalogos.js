import { nombrePresentacion, q } from './formato.js'
import { extraPresentaciones } from './presentaciones.js'

// Configuración de las pantallas de mantenimiento (las que en la agrodistribuidora eran *Component.vue casi iguales).
// campo: { key, label, tipo: texto|password|dinero|select|check|area, requerido, opciones, opcionesDe, soloAdmin, ancho }
//   select con crearEn (endpoint) y nuevo (título): botón + para crear la opción sin salir del formulario.
// columna: { label, valor(fila), formato: 'q'|'bool' }

export const catalogos = {
  categorias: {
    titulo: 'Categorías',
    endpoint: '/categorias',
    campos: [{ key: 'nombre', label: 'Nombre', requerido: true }],
    columnas: [{ label: 'Nombre', valor: (r) => r.nombre }],
  },
  marcas: {
    titulo: 'Marcas',
    ayuda: 'Cada marca se escribe una sola vez; los productos la eligen de la lista.',
    endpoint: '/marcas',
    campos: [{ key: 'nombre', label: 'Nombre', requerido: true }],
    columnas: [{ label: 'Nombre', valor: (r) => r.nombre }],
  },
  tamanos: {
    titulo: 'Tamaños / capacidades',
    ayuda: 'Por ejemplo: 8 onz, 16 onz, Galón, 5 libras. Los productos lo eligen de la lista.',
    endpoint: '/tamanos',
    campos: [{ key: 'nombre', label: 'Nombre', requerido: true }],
    columnas: [{ label: 'Nombre', valor: (r) => r.nombre }],
  },
  ubicaciones: {
    titulo: 'Ubicaciones',
    ayuda: 'Bodegas, tiendas o mostradores donde se guarda mercadería.',
    endpoint: '/ubicaciones',
    campos: [{ key: 'nombre', label: 'Nombre', requerido: true }],
    columnas: [{ label: 'Nombre', valor: (r) => r.nombre }],
  },
  clientes: {
    titulo: 'Clientes',
    endpoint: '/clientes',
    vendedorEdita: true,
    campos: [
      { key: 'nombre', label: 'Nombre', requerido: true },
      { key: 'nit', label: 'NIT', inicial: 'CF', ancho: 6 },
      { key: 'telefono', label: 'Teléfono', ancho: 6 },
      { key: 'direccion', label: 'Dirección' },
      // Crédito: quién responde por el cliente. El límite solo lo pone el administrador (vacío = sin límite).
      { key: 'fiadorNombre', label: 'Fiador (nombre)' },
      { key: 'fiadorTelefono', label: 'Teléfono del fiador', ancho: 6 },
      { key: 'fiadorDpi', label: 'DPI del fiador', ancho: 6 },
      { key: 'limiteCredito', label: 'Límite de crédito (vacío = sin límite)', tipo: 'dinero', vacioEsNulo: true, soloAdmin: true },
    ],
    columnas: [
      { label: 'Nombre', valor: (r) => r.nombre },
      { label: 'NIT', valor: (r) => r.nit },
      { label: 'Teléfono', valor: (r) => r.telefono },
      { label: 'Fiador', valor: (r) => r.fiadorNombre },
      { label: 'Límite', valor: (r) => r.limiteCredito, formato: 'q', soloAdmin: true },
    ],
  },
  proveedores: {
    titulo: 'Proveedores',
    endpoint: '/proveedores',
    campos: [
      { key: 'empresa', label: 'Empresa', requerido: true },
      { key: 'contacto', label: 'Contacto', ancho: 6 },
      { key: 'telefono', label: 'Teléfono', ancho: 6 },
      { key: 'direccion', label: 'Dirección' },
      { key: 'descripcion', label: 'Descripción', tipo: 'area' },
    ],
    columnas: [
      { label: 'Empresa', valor: (r) => r.empresa },
      { label: 'Contacto', valor: (r) => r.contacto },
      { label: 'Teléfono', valor: (r) => r.telefono },
    ],
  },
  usuarios: {
    titulo: 'Usuarios',
    ayuda: 'Cada persona con su propio usuario: así se sabe quién vendió y quién atendió cada caja.',
    endpoint: '/usuarios',
    campos: [
      { key: 'nombre', label: 'Nombre', requerido: true, ancho: 6 },
      { key: 'apellido', label: 'Apellido', ancho: 6 },
      { key: 'usuario', label: 'Usuario', requerido: true, ancho: 6 },
      {
        key: 'rol',
        label: 'Rol',
        tipo: 'select',
        requerido: true,
        ancho: 6,
        inicial: 'vendedor',
        opciones: [
          { id: 'vendedor', nombre: 'Vendedor / cajero' },
          { id: 'encargado', nombre: 'Encargado (vende e ingresa mercadería, sin costos)' },
          { id: 'admin', nombre: 'Administrador' },
        ],
      },
      { key: 'password', label: 'Contraseña (mínimo 6; vacío = no cambiar)', tipo: 'password' },
    ],
    columnas: [
      { label: 'Nombre', valor: (r) => `${r.nombre} ${r.apellido}` },
      { label: 'Usuario', valor: (r) => r.usuario },
      { label: 'Rol', valor: (r) => ({ admin: 'Administrador', encargado: 'Encargado', vendedor: 'Vendedor' })[r.rol] },
    ],
  },
  productos: {
    titulo: 'Productos',
    ayuda: 'Marca, capacidad o tamaño distintos se registran como productos distintos.',
    endpoint: '/productos',
    grande: true,
    extra: extraPresentaciones,
    campos: [
      { key: 'nombre', label: 'Producto', requerido: true, ancho: 8 },
      { key: 'unidadBase', label: 'Unidad más pequeña', inicial: 'unidad', requerido: true, ancho: 4 },
      { key: 'marcaId', label: 'Marca', tipo: 'select', opcionesDe: '/marcas/select', crearEn: '/marcas', nuevo: 'Nueva marca', ancho: 4 },
      { key: 'tamanoId', label: 'Tamaño / capacidad', tipo: 'select', opcionesDe: '/tamanos/select', crearEn: '/tamanos', nuevo: 'Nuevo tamaño / capacidad', ancho: 4 },
      { key: 'categoriaId', label: 'Categoría', tipo: 'select', opcionesDe: '/categorias/select', crearEn: '/categorias', nuevo: 'Nueva categoría', ancho: 4 },
      { key: 'tieneVencimiento', label: 'Tiene fecha de vencimiento', tipo: 'check' },
      { key: 'descripcion', label: 'Descripción', tipo: 'area' },
    ],
    columnas: [
      { label: 'Producto', valor: (r) => r.nombre },
      { label: 'Marca', valor: (r) => r.marca?.nombre },
      { label: 'Tamaño', valor: (r) => r.tamano?.nombre },
      { label: 'Presentaciones', valor: (r) => r.presentaciones.map(nombrePresentacion).join('\n') },
      {
        label: 'Precios (unidad / menudeo / mayoreo)',
        clase: 'col-precios',
        valor: (r) => r.presentaciones.map((p) => [p.precioUnidad, p.precioMenudeo, p.precioMayoreo].map(q).join(' / ')).join('\n'),
      },
      { label: 'Costo', valor: (r) => `Q ${Number(r.costo).toFixed(4)} / ${r.unidadBase}`, soloAdmin: true },
    ],
  },
}
