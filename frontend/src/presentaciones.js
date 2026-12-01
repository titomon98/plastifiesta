// Formulario de presentaciones del producto: "Fardo = 10 × Quinientas" y el sistema calcula las unidades.
// Cada fila: { k, id?, nombre, cuantos, de: 'base' | k de otra fila, codigo, precioUnidad, precioMenudeo, precioMayoreo }
import { markRaw } from 'vue'
import Presentaciones from './components/Presentaciones.vue'

let sig = 0
export const filaNueva = (nombre = '') => ({
  k: ++sig, nombre, cuantos: 1, de: 'base', codigo: '', precioUnidad: '', precioMenudeo: '', precioMayoreo: '',
})

/** Unidades base de una fila, siguiendo la cadena "contiene N de…". 0 si hay un ciclo o falta un dato. */
export function unidadesDe(filas, k, visto = new Set()) {
  const f = filas.find((x) => x.k === k)
  if (!f || visto.has(k) || !(f.cuantos >= 1)) return 0
  visto.add(k)
  return Math.trunc(f.cuantos) * (f.de === 'base' ? 1 : unidadesDe(filas, f.de, visto))
}

/** Del producto guardado al formulario: cada presentación se expresa con la más grande que la divide exacto. */
function desde(fila) {
  const filas = (fila?.presentaciones ?? []).map((p) => ({ ...filaNueva(), ...p, codigo: p.codigo ?? '', unidades: p.unidades }))
  for (const f of filas) {
    const madre = filas
      .filter((o) => o.unidades < f.unidades && f.unidades % o.unidades === 0 && o.unidades > 1)
      .sort((a, b) => b.unidades - a.unidades)[0]
    f.de = madre ? madre.k : 'base'
    f.cuantos = madre ? f.unidades / madre.unidades : f.unidades
  }
  if (!filas.length) filas.push(filaNueva('Unidad'))
  const mayor = [...filas].sort((a, b) => b.unidades - a.unidades)[0]
  const minimo = Number(fila?.existenciaMinima ?? 0)
  return {
    filas,
    costoDe: mayor.k,
    costoValor: fila?.costo != null ? (Number(fila.costo) * (mayor.unidades ?? 1)).toFixed(2) : '',
    minimoDe: mayor.k,
    minimoCuantos: minimo && mayor.unidades ? +(minimo / mayor.unidades).toFixed(2) : 0,
  }
}

/** Del formulario al cuerpo que espera la API. */
function hacia(r) {
  const u = (k) => unidadesDe(r.filas, k)
  const malas = r.filas.filter((f) => !u(f.k))
  if (malas.length) throw new Error(`Revise cuántas unidades trae: ${malas.map((f) => f.nombre || 'sin nombre').join(', ')}`)
  const cuerpo = {
    presentaciones: r.filas.map((f) => ({
      id: f.id,
      nombre: f.nombre.trim(),
      unidades: u(f.k),
      codigo: f.codigo?.trim() || null,
      precioUnidad: Number(f.precioUnidad || 0).toFixed(2),
      precioMenudeo: Number(f.precioMenudeo || 0).toFixed(2),
      precioMayoreo: Number(f.precioMayoreo || 0).toFixed(2),
    })),
    existenciaMinima: Math.round(Number(r.minimoCuantos || 0) * (u(r.minimoDe) || 0)),
  }
  if (r.costoValor !== '' && u(r.costoDe)) cuerpo.costo = (Number(r.costoValor) / u(r.costoDe)).toFixed(6)
  return cuerpo
}

export const extraPresentaciones = { componente: markRaw(Presentaciones), desde, hacia }
