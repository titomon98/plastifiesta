<script setup>
// Lotes por fecha de vencimiento: qué revisar, dónde está y cuánto queda. El encargado da de baja lo que retira.
import { onMounted, ref } from 'vue'
import { api, avisos, esAdmin } from '../api.js'
import BajaModal from '../components/BajaModal.vue'
import LotesModal from '../components/LotesModal.vue'
import { desglose, dmy, estadoLote, nombreProducto } from '../formato.js'

const filtro = ref('aviso')
const datos = ref({ dias: 30, lotes: [], sinFecha: [] })
const baja = ref(null)
const lotesDe = ref(null)
const dias = ref(30)

async function cargar() {
  try {
    datos.value = await api('/vencimientos', { query: { filtro: filtro.value || undefined } })
    dias.value = datos.value.dias
  } catch (e) {
    avisos.error(e)
  }
}

async function guardarDias() {
  try {
    await api('/vencimientos/dias', { method: 'PUT', body: { dias: dias.value } })
    avisos.ok(`Aviso ${dias.value} días antes`)
    cargar()
  } catch (e) {
    avisos.error(e)
  }
}

const darDeBaja = (l) => (baja.value = { producto: l.producto, ubicacionId: l.ubicacionId, loteId: l.id, motivo: 'vencido' })
const fmt = (n, p) => desglose(n, p.presentaciones, p.unidadBase)

onMounted(cargar)
</script>

<template>
  <div class="card">
    <div class="body">
      <div class="row g-2 align-items-center mb-3">
        <div class="col-auto">
          <select v-model="filtro" class="form-control" @change="cargar">
            <option value="aviso">Vencidos y por vencer ({{ datos.dias }} días)</option>
            <option value="vencidos">Solo vencidos</option>
            <option value="">Todos los lotes</option>
          </select>
        </div>
        <form v-if="esAdmin()" class="col-auto ml-md-auto d-flex align-items-center" @submit.prevent="guardarDias">
          <label for="dias" class="mb-0 mr-2 small">Avisar</label>
          <input id="dias" v-model.number="dias" type="number" min="1" max="365" class="form-control" style="width: 90px" required />
          <span class="mx-2 small">días antes</span>
          <button class="btn btn-outline-primary">Guardar</button>
        </form>
      </div>

      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead><tr><th>Producto</th><th>Ubicación</th><th>Vence</th><th>Lote</th><th>Quedan</th><th /></tr></thead>
          <tbody>
            <tr v-for="l in datos.lotes" :key="l.id">
              <td>{{ nombreProducto(l.producto) }}</td>
              <td>{{ l.ubicacion.nombre }}</td>
              <td>
                {{ dmy(l.vencimiento) }}
                <span class="badge d-block mt-1" :class="estadoLote(l.vencimiento, datos.dias).clase">{{ estadoLote(l.vencimiento, datos.dias).texto }}</span>
              </td>
              <td>{{ l.codigo || '—' }}</td>
              <td><b>{{ fmt(l.cantidad, l.producto) }}</b></td>
              <td class="text-right"><button class="btn btn-sm btn-outline-danger" @click="darDeBaja(l)">Dar de baja</button></td>
            </tr>
            <tr v-if="!datos.lotes.length"><td colspan="6" class="text-center text-muted py-4">Nada por vencer</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div v-if="datos.sinFecha.length" class="card">
    <div class="body">
      <h6>Existencia sin fecha de vencimiento</h6>
      <p class="small text-muted">Productos con vencimiento cuya existencia todavía no tiene fecha: repártala en lotes para que el sistema avise.</p>
      <table v-tarjetas class="table align-middle mb-0">
        <thead><tr><th>Producto</th><th>Ubicación</th><th>Sin fecha</th><th /></tr></thead>
        <tbody>
          <tr v-for="e in datos.sinFecha" :key="e.id">
            <td>{{ nombreProducto(e.producto) }}</td>
            <td>{{ e.ubicacion.nombre }}</td>
            <td>{{ fmt(e.sinFecha, e.producto) }}</td>
            <td class="text-right"><button class="btn btn-sm btn-primary" @click="lotesDe = e">Repartir en lotes</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <BajaModal v-if="baja" :inicial="baja" @cerrar="baja = null" @listo="(baja = null), cargar()" />
  <LotesModal v-if="lotesDe" :producto="lotesDe.producto" :ubicacion="lotesDe.ubicacion" @cerrar="(lotesDe = null), cargar()" @cambio="cargar" />
</template>
