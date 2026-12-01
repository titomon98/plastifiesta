const TZ = 'America/Guatemala'
const fechaHora = new Intl.DateTimeFormat('es-GT', {
  timeZone: TZ,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** Q 1,234.50 */
export const q = (v) =>
  'Q ' + Number(v ?? 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** dd/mm/aaaa hh:mm en hora de Guatemala */
export const fecha = (d) => (d ? fechaHora.format(new Date(d)) : '')

/** aaaa-mm-dd de hoy en Guatemala (para <input type="date">) */
export const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())

/** Importes en centavos enteros para no sumar floats. */
export const centavos = (v) => Math.round(Number(v || 0) * 100)
export const deCentavos = (c) => (c / 100).toFixed(2)

export const nombreProducto = (p) => [p.nombre, p.marca, p.presentacion].filter(Boolean).join(' · ')

export const TIPOS_PRECIO = [
  { tipo: 'unidad', etiqueta: 'Unidad', campo: 'precioUnidad' },
  { tipo: 'menudeo', etiqueta: 'Menudeo', campo: 'precioMenudeo' },
  { tipo: 'mayoreo', etiqueta: 'Mayoreo', campo: 'precioMayoreo' },
]
