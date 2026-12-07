// Lectura de CSV guardado desde Excel (sin librerías): separador coma o punto y coma, comillas, UTF-8 o Windows-1252.

/** Excel en español guarda "CSV (delimitado por comas)" en Windows-1252; "CSV UTF-8" en UTF-8. */
export async function leerTexto(archivo) {
  const bytes = await archivo.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

export function parsearCsv(texto) {
  const primera = texto.split(/\r?\n/, 1)[0]
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ';' : ','
  const filas = []
  let fila = []
  let campo = ''
  let comillas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') (campo += '"'), i++
      else if (c === '"') comillas = false
      else campo += c
    } else if (c === '"') comillas = true
    else if (c === sep) fila.push(campo), (campo = '')
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      fila.push(campo)
      filas.push(fila)
      fila = []
      campo = ''
    } else campo += c
  }
  if (campo || fila.length) filas.push([...fila, campo])
  return filas.filter((f) => f.some((x) => x.trim()))
}

export function aCsv(filas) {
  const celda = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
  return '﻿' + filas.map((f) => f.map(celda).join(',')).join('\r\n')
}
