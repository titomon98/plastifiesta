// Configuración de las pantallas de mantenimiento (las que en la agrodistribuidora eran *Component.vue casi iguales).
// campo: { key, label, tipo: texto|password|dinero|select|check|area, requerido, opciones, opcionesDe, soloAdmin, ancho }
// columna: { label, valor(fila), formato: 'q'|'bool' }

export const catalogos = {
  categorias: {
    titulo: 'Categorías',
    endpoint: '/categorias',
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
    ],
    columnas: [
      { label: 'Nombre', valor: (r) => r.nombre },
      { label: 'NIT', valor: (r) => r.nit },
      { label: 'Teléfono', valor: (r) => r.telefono },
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
          { id: 'admin', nombre: 'Administrador' },
        ],
      },
      { key: 'password', label: 'Contraseña (mínimo 6; vacío = no cambiar)', tipo: 'password' },
    ],
    columnas: [
      { label: 'Nombre', valor: (r) => `${r.nombre} ${r.apellido}` },
      { label: 'Usuario', valor: (r) => r.usuario },
      { label: 'Rol', valor: (r) => (r.rol === 'admin' ? 'Administrador' : 'Vendedor') },
    ],
  },
  productos: {
    titulo: 'Productos',
    ayuda: 'Marca, capacidad o tamaño distintos se registran como productos distintos.',
    endpoint: '/productos',
    grande: true,
    campos: [
      { key: 'codigo', label: 'Código de barras', ancho: 6 },
      { key: 'categoriaId', label: 'Categoría', tipo: 'select', opcionesDe: '/categorias/select', ancho: 6 },
      { key: 'nombre', label: 'Producto', requerido: true },
      { key: 'marca', label: 'Marca', ancho: 6 },
      { key: 'presentacion', label: 'Tamaño / capacidad', ancho: 6 },
      { key: 'costo', label: 'Costo de compra', tipo: 'dinero', soloAdmin: true, ancho: 3 },
      { key: 'precioUnidad', label: 'Precio unidad', tipo: 'dinero', requerido: true, ancho: 3 },
      { key: 'precioMenudeo', label: 'Precio menudeo', tipo: 'dinero', requerido: true, ancho: 3 },
      { key: 'precioMayoreo', label: 'Precio mayoreo', tipo: 'dinero', requerido: true, ancho: 3 },
      { key: 'tieneVencimiento', label: 'Tiene fecha de vencimiento', tipo: 'check' },
      { key: 'descripcion', label: 'Descripción', tipo: 'area' },
    ],
    columnas: [
      { label: 'Código', valor: (r) => r.codigo },
      { label: 'Producto', valor: (r) => [r.nombre, r.presentacion].filter(Boolean).join(' · ') },
      { label: 'Marca', valor: (r) => r.marca },
      { label: 'Categoría', valor: (r) => r.categoria?.nombre },
      { label: 'Costo', valor: (r) => r.costo, formato: 'q', soloAdmin: true },
      { label: 'Unidad', valor: (r) => r.precioUnidad, formato: 'q' },
      { label: 'Menudeo', valor: (r) => r.precioMenudeo, formato: 'q' },
      { label: 'Mayoreo', valor: (r) => r.precioMayoreo, formato: 'q' },
    ],
  },
}
