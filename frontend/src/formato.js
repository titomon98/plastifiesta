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

/** 2026-12-22 -> 22/12/2026 (columnas date, sin hora) */
export const dmy = (iso) => (iso ? iso.split('-').reverse().join('/') : '')

/** aaaa-mm-dd de hoy en Guatemala (para <input type="date">) */
export const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())

/** Importes en centavos enteros para no sumar floats. */
export const centavos = (v) => Math.round(Number(v || 0) * 100)
export const deCentavos = (c) => (c / 100).toFixed(2)

export const nombreProducto = (p) => [p.nombre, p.marca?.nombre, p.tamano?.nombre].filter(Boolean).join(' · ')

export const TIPOS_PRECIO = [
  { tipo: 'unidad', etiqueta: 'Unidad', campo: 'precioUnidad' },
  { tipo: 'menudeo', etiqueta: 'Menudeo', campo: 'precioMenudeo' },
  { tipo: 'mayoreo', etiqueta: 'Mayoreo', campo: 'precioMayoreo' },
]

const miles = (n) => Number(n).toLocaleString('es-GT')

/** "Fardo (5,000)"; si es la unidad base, solo el nombre. */
export const nombrePresentacion = (pr) => (pr.unidades > 1 ? `${pr.nombre} (${miles(pr.unidades)})` : pr.nombre)

/**
 * Existencia en unidad base expresada en presentaciones, de la más grande a la más chica:
 * 23,520 bolsas -> "4 Fardo + 7 Quinientas + 20 bolsa".
 */
export function desglose(unidades, presentaciones = [], unidadBase = 'unidad') {
  let resto = Number(unidades) || 0
  const partes = []
  for (const pr of [...presentaciones].sort((a, b) => b.unidades - a.unidades)) {
    const n = Math.floor(resto / pr.unidades)
    if (n > 0) partes.push(`${miles(n)} ${pr.nombre}`)
    resto -= n * pr.unidades
  }
  if (resto > 0 || !partes.length) partes.push(`${miles(resto)} ${unidadBase}`)
  return partes.join(' + ')
}

/** Días que faltan para una fecha aaaa-mm-dd (negativo = ya pasó). */
export const diasPara = (iso) => Math.round((new Date(`${iso}T12:00:00`) - new Date(`${hoy()}T12:00:00`)) / 864e5)

/** Etiqueta de un lote según su vencimiento y los días de aviso. */
export const estadoLote = (vencimiento, diasAviso = 30) => {
  const d = diasPara(vencimiento)
  if (d < 0) return { texto: `venció hace ${-d} día${d === -1 ? '' : 's'}`, clase: 'badge-danger' }
  if (d === 0) return { texto: 'vence hoy', clase: 'badge-danger' }
  if (d <= diasAviso) return { texto: `vence en ${d} día${d === 1 ? '' : 's'}`, clase: 'badge-warning' }
  return { texto: `faltan ${d} días`, clase: 'badge-success' }
}
