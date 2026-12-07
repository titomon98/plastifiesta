<script setup>
// Carga inicial de productos desde el Excel del cliente (guardado como CSV). Primero valida y muestra los errores
// por fila; solo importa cuando no hay errores, y todo de una vez (si algo falla, no se guarda nada).
import { ref } from 'vue'
import { api, avisos } from '../api.js'
import { aCsv, leerTexto, parsearCsv } from '../csv.js'

const COLUMNAS = [
  ['producto', 'Producto'],
  ['marca', 'Marca'],
  ['tamano', 'Tamaño'],
  ['categoria', 'Categoría'],
  ['unidadBase', 'Unidad base'],
  ['presentacion', 'Presentación'],
  ['unidades', 'Unidades'],
  ['codigo', 'Código de barras'],
  ['precioPublico', 'Precio público'],
  ['precioMenudeo', 'Precio menudeo'],
  ['precioMayoreo', 'Precio mayoreo'],
  ['costo', 'Costo'],
  ['vencimiento', 'Vence (sí/no)'],
  ['existencia', 'Existencia'],
  ['ubicacion', 'Ubicación'],
]
// Otros nombres de columna que se aceptan (sin tildes, mayúsculas ni espacios).
const ALIAS = {
  tamanocapacidad: 'tamano', capacidad: 'tamano', codigo: 'codigo', preciounidad: 'precioPublico', publico: 'precioPublico',
  preciociento: 'precioMenudeo', menudeo: 'precioMenudeo', preciomayorista: 'precioMayoreo', mayoreo: 'precioMayoreo',
  costodecompra: 'costo', vence: 'vencimiento', tienevencimiento: 'vencimiento', vencesino: 'vencimiento',
  existenciaactual: 'existencia', cantidad: 'unidades', unidadesporpresentacion: 'unidades',
}
const normal = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '')
const CLAVE = Object.fromEntries([...COLUMNAS.map(([k, t]) => [normal(t), k]), ...Object.entries(ALIAS)])

const archivo = ref(null)
const filas = ref([])
const desconocidas = ref([])
const resultado = ref(null)
const trabajando = ref(false)

function plantilla() {
  const ejemplo = [
    ['Bolsa', 'Marca A', '8x12', 'Bolsas', 'bolsa', 'Ciento', 100, '', 15, 14, 13, 11, 'no', 3, 'Principal'],
    ['Bolsa', 'Marca A', '8x12', 'Bolsas', 'bolsa', 'Quinientas', 500, '', 65, 63, 60, 52, 'no', 4, 'Principal'],
    ['Bolsa', 'Marca A', '8x12', 'Bolsas', 'bolsa', 'Fardo', 5000, '', 625, 610, 600, 520, 'no', 1, 'Principal'],
    ['Gelatina', 'Marca B', '85 g', 'Abarrotes', 'sobre', 'Sobre', 1, '7401234567890', 5, 4.5, 4, 3, 'sí', 24, 'Principal'],
  ]
  const url = URL.createObjectURL(new Blob([aCsv([COLUMNAS.map(([, t]) => t), ...ejemplo])], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: 'Plantilla-productos-Plastifiesta.csv' }).click()
  URL.revokeObjectURL(url)
}

async function elegir(e) {
  const f = e.target.files[0]
  resultado.value = null
  filas.value = []
  if (!f) return
  if (!/\.csv$/i.test(f.name)) return avisos.error('Guarde el Excel como CSV: Archivo → Guardar como → "CSV UTF-8 (delimitado por comas)"')
  archivo.value = f.name
  const [encabezado, ...datos] = parsearCsv(await leerTexto(f))
  const claves = encabezado.map((t) => CLAVE[normal(t)])
  desconocidas.value = encabezado.filter((_, i) => !claves[i] && encabezado[i].trim())
  // fila = número de fila en el Excel (la 1 es el encabezado).
  filas.value = datos.map((d, i) => Object.fromEntries([['fila', i + 2], ...claves.map((k, j) => [k, (d[j] ?? '').trim()]).filter(([k]) => k)]))
  if (!claves.includes('producto')) return avisos.error('No se encontró la columna "Producto"')
  enviar(false)
}

async function enviar(confirmar) {
  trabajando.value = true
  try {
    resultado.value = await api('/productos/importar', { method: 'POST', body: { confirmar, filas: filas.value } })
    if (resultado.value.importado) avisos.ok(`${resultado.value.productos} productos importados`)
  } catch (e) {
    avisos.error(e)
  } finally {
    trabajando.value = false
  }
}
</script>

<template>
  <div class="card">
    <div class="body">
      <ol class="small mb-3 pl-3">
        <li>Descargue la <a href="#" @click.prevent="plantilla">plantilla</a> y llénela en Excel: <b>una fila por presentación</b> (ciento, quinientas, fardo…). Las filas con el mismo producto, marca y tamaño forman un producto.</li>
        <li><b>Unidades</b> = cuántas unidades base trae la presentación (fardo de 5,000 bolsas = 5000). <b>Costo</b> y <b>Existencia</b> son de esa presentación.</li>
        <li>Guarde como <b>CSV UTF-8 (delimitado por comas)</b> y súbalo aquí. Primero se revisa; nada se guarda hasta que presione Importar.</li>
      </ol>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <button class="btn btn-outline-primary mr-2" @click="plantilla"><i class="zmdi zmdi-download mr-1" />Plantilla</button>
        <label class="btn btn-primary mb-0">
          <i class="zmdi zmdi-upload mr-1" />Elegir archivo CSV
          <input type="file" accept=".csv,text/csv" class="d-none" @change="elegir" />
        </label>
        <span v-if="archivo" class="ml-2 small">{{ archivo }} · {{ filas.length }} filas</span>
      </div>
      <div v-if="desconocidas.length" class="alert alert-warning small mt-3 mb-0">Columnas que no se usan: {{ desconocidas.join(', ') }}</div>
    </div>
  </div>

  <div v-if="resultado" class="card">
    <div class="body">
      <div v-if="resultado.importado" class="alert alert-success">
        Listo: {{ resultado.productos }} productos y {{ resultado.presentaciones }} presentaciones importados
        ({{ resultado.conExistencia }} con existencia inicial).
      </div>
      <template v-else>
        <p>
          <b>{{ resultado.productos }}</b> productos y <b>{{ resultado.presentaciones }}</b> presentaciones;
          {{ resultado.conExistencia }} con existencia inicial.
        </p>
        <p v-if="resultado.nuevos.marcas.length || resultado.nuevos.tamanos.length || resultado.nuevos.categorias.length" class="small">
          Se crearán:
          <span v-if="resultado.nuevos.marcas.length">marcas {{ resultado.nuevos.marcas.join(', ') }}. </span>
          <span v-if="resultado.nuevos.tamanos.length">Tamaños {{ resultado.nuevos.tamanos.join(', ') }}. </span>
          <span v-if="resultado.nuevos.categorias.length">Categorías {{ resultado.nuevos.categorias.join(', ') }}.</span>
        </p>
        <div v-if="resultado.errores.length">
          <div class="alert alert-danger">Corrija {{ resultado.errores.length }} error{{ resultado.errores.length === 1 ? '' : 'es' }} en el Excel y vuelva a subirlo.</div>
          <table v-tarjetas class="table table-sm">
            <thead><tr><th style="width: 80px">Fila</th><th>Error</th></tr></thead>
            <tbody>
              <tr v-for="(e, i) in resultado.errores" :key="i"><td>{{ e.fila || '—' }}</td><td>{{ e.mensaje }}</td></tr>
            </tbody>
          </table>
        </div>
        <button v-else class="btn btn-success btn-lg" :disabled="trabajando || !resultado.productos" @click="enviar(true)">
          <i class="zmdi zmdi-check mr-1" />Importar {{ resultado.productos }} productos
        </button>
      </template>
    </div>
  </div>
</template>
