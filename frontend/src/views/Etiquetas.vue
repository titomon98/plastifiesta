<script setup>
// Hoja de etiquetas con código de barras para pegar en la mercadería (sobre todo la que no trae código de fábrica).
import JsBarcode from 'jsbarcode'
import { ref } from 'vue'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import { nombrePresentacion, nombreProducto, q } from '../formato.js'

const lineas = ref([])
const imprimir = () => window.print()
const conPrecio = ref(true)

function agregar(p) {
  const existente = lineas.value.find((l) => l.presentacion.id === p.id)
  if (existente) existente.cantidad++
  else lineas.value.push({ presentacion: p, cantidad: 1 })
}

const etiquetas = () =>
  lineas.value.filter((l) => l.presentacion.codigo).flatMap((l) => Array.from({ length: Math.min(l.cantidad || 0, 500) }, () => l.presentacion))

/** EAN-13 o UPC si el código lo es (con su dígito verificador); cualquier otro, Code 128. */
function dibujar(svg, codigo) {
  const opciones = { height: 40, width: 1.6, fontSize: 13, margin: 0 }
  const formato = /^\d{13}$/.test(codigo) ? 'EAN13' : /^\d{12}$/.test(codigo) ? 'UPC' : 'CODE128'
  try {
    JsBarcode(svg, codigo, { ...opciones, format: formato, flat: true })
  } catch {
    JsBarcode(svg, codigo, { ...opciones, format: 'CODE128' })
  }
}
</script>

<template>
  <div class="card no-print">
    <div class="body">
      <p class="text-muted small">
        Busque o escanee las presentaciones y escriba cuántas etiquetas necesita de cada una. Si alguna no tiene código, genérelo en
        Productos → Editar → <b>Generar</b>.
      </p>
      <BuscadorProducto placeholder="Buscar presentación…" @elegir="agregar" />

      <div class="table-responsive mt-3">
        <table v-tarjetas class="table align-middle mb-0">
          <thead>
            <tr><th>Presentación</th><th>Código</th><th style="width: 130px">Etiquetas</th><th /></tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in lineas" :key="l.presentacion.id">
              <td>{{ nombreProducto(l.presentacion.producto) }} · <b>{{ nombrePresentacion(l.presentacion) }}</b></td>
              <td>
                <span v-if="l.presentacion.codigo">{{ l.presentacion.codigo }}</span>
                <span v-else class="text-danger font-weight-bold">Sin código</span>
              </td>
              <td><input v-model.number="l.cantidad" type="number" min="1" max="500" class="form-control text-center" /></td>
              <td><button class="btn btn-outline-danger" title="Quitar" @click="lineas.splice(i, 1)"><i class="zmdi zmdi-close" /></button></td>
            </tr>
            <tr v-if="!lineas.length">
              <td colspan="4" class="text-center text-muted py-4">Agregue presentaciones para imprimir sus etiquetas</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="d-flex flex-wrap align-items-center mt-3 gap-2">
        <div class="form-check mr-3">
          <input id="con-precio" v-model="conPrecio" type="checkbox" class="form-check-input" />
          <label for="con-precio" class="form-check-label">Incluir precio público</label>
        </div>
        <button class="btn btn-primary ml-auto" :disabled="!etiquetas().length" @click="imprimir">
          <i class="zmdi zmdi-print mr-1" />Imprimir {{ etiquetas().length }} etiqueta{{ etiquetas().length === 1 ? '' : 's' }}
        </button>
      </div>
    </div>
  </div>

  <!-- Vista previa en pantalla; al imprimir es lo único que sale. -->
  <div class="hoja-etiquetas">
    <div v-for="(p, i) in etiquetas()" :key="i" class="etiqueta">
      <div class="etiqueta-nombre">{{ nombreProducto(p.producto) }}</div>
      <div class="etiqueta-presentacion">
        {{ nombrePresentacion(p) }}<b v-if="conPrecio" class="ml-1">{{ q(p.precioUnidad) }}</b>
      </div>
      <svg :ref="(el) => el && dibujar(el, p.codigo)" />
    </div>
  </div>
</template>

<style scoped>
.hoja-etiquetas {
  display: grid;
  grid-template-columns: repeat(auto-fill, 50mm);
  gap: 2mm;
  margin-top: 1rem;
}
.etiqueta {
  width: 50mm;
  height: 30mm;
  padding: 1.5mm 2mm;
  overflow: hidden;
  border: 1px dashed #c8ccd6;
  background: #fff;
  color: #171a21;
  text-align: center;
  break-inside: avoid;
}
.etiqueta-nombre {
  font-size: 9pt;
  font-weight: 700;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.etiqueta-presentacion {
  font-size: 8pt;
  line-height: 1.2;
  margin-bottom: 1mm;
}
.etiqueta svg {
  max-width: 100%;
  height: 17mm;
}
@media print {
  .hoja-etiquetas {
    margin: 0;
  }
  .etiqueta {
    border-color: #e6e8ee;
  }
}
</style>
