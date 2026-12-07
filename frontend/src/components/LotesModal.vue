<script setup>
// Lotes de un producto en una ubicación y reparto de la existencia "sin fecha" (la de antes del sistema) en lotes.
import { computed, onMounted, ref } from 'vue'
import { api, avisos } from '../api.js'
import { desglose, dmy, estadoLote, nombrePresentacion, nombreProducto } from '../formato.js'
import Modal from './Modal.vue'

const props = defineProps({ producto: Object, ubicacion: Object })
const emit = defineEmits(['cerrar', 'cambio'])
const datos = ref(null)
const reparto = ref([])
const guardando = ref(false)
const presentaciones = computed(() => [...props.producto.presentaciones].sort((a, b) => b.unidades - a.unidades))
const unidadesDe = (r) => (presentaciones.value.find((p) => p.id === r.presentacionId)?.unidades ?? 1) * (r.cantidad || 0)
const repartido = computed(() => reparto.value.reduce((a, r) => a + unidadesDe(r), 0))
const fmt = (n) => desglose(n, props.producto.presentaciones, props.producto.unidadBase)

async function cargar() {
  try {
    datos.value = await api('/lotes', { query: { productoId: props.producto.id, ubicacionId: props.ubicacion.id } })
  } catch (e) {
    avisos.error(e)
  }
}
const agregarFila = () => reparto.value.push({ vencimiento: '', codigo: '', presentacionId: presentaciones.value[0]?.id, cantidad: '' })

async function repartir() {
  if (repartido.value > datos.value.sinFecha) return avisos.error('Está repartiendo más de lo que hay sin fecha')
  guardando.value = true
  try {
    datos.value = await api('/lotes/repartir', {
      method: 'POST',
      body: {
        productoId: props.producto.id,
        ubicacionId: props.ubicacion.id,
        lotes: reparto.value.map((r) => ({ vencimiento: r.vencimiento, codigo: r.codigo || undefined, cantidad: unidadesDe(r) })),
      },
    })
    reparto.value = []
    avisos.ok('Lotes registrados')
    emit('cambio')
  } catch (e) {
    avisos.error(e)
  } finally {
    guardando.value = false
  }
}

onMounted(cargar)
</script>

<template>
  <Modal :titulo="`Lotes · ${nombreProducto(producto)} · ${ubicacion.nombre}`" tamano="modal-lg" @cerrar="emit('cerrar')">
    <template v-if="datos">
      <table v-tarjetas class="table align-middle">
        <thead><tr><th>Vence</th><th>Lote</th><th>Quedan</th><th /></tr></thead>
        <tbody>
          <tr v-for="l in datos.lotes" :key="l.id">
            <td>{{ dmy(l.vencimiento) }}</td>
            <td>{{ l.codigo || '—' }}</td>
            <td>{{ fmt(l.cantidad) }}</td>
            <td><span class="badge" :class="estadoLote(l.vencimiento).clase">{{ estadoLote(l.vencimiento).texto }}</span></td>
          </tr>
          <tr v-if="datos.sinFecha > 0" class="table-warning">
            <td colspan="2"><b>Sin fecha registrada</b></td>
            <td>{{ fmt(datos.sinFecha) }}</td>
            <td><button v-if="!reparto.length" class="btn btn-sm btn-primary" @click="agregarFila">Repartir en lotes</button></td>
          </tr>
          <tr v-if="!datos.lotes.length && datos.sinFecha <= 0"><td colspan="4" class="text-center text-muted py-3">Sin existencia</td></tr>
        </tbody>
      </table>

      <form v-if="reparto.length" id="form-reparto" @submit.prevent="repartir">
        <p class="small text-muted mb-2">
          Escriba la fecha de vencimiento de la mercadería que ya tiene. Lo que no reparta se queda como "sin fecha". La existencia no cambia.
        </p>
        <div v-for="(r, i) in reparto" :key="i" class="row g-2 align-items-end mb-2">
          <div class="col-6 col-md-3"><label class="form-label small mb-1">Vence</label><input v-model="r.vencimiento" type="date" class="form-control" required /></div>
          <div class="col-6 col-md-2"><label class="form-label small mb-1">Lote (opcional)</label><input v-model.trim="r.codigo" class="form-control" maxlength="40" /></div>
          <div class="col-5 col-md-2"><label class="form-label small mb-1">Cantidad</label><input v-model.number="r.cantidad" type="number" min="1" step="1" class="form-control" required /></div>
          <div class="col-5 col-md-4">
            <select v-model="r.presentacionId" class="form-control" aria-label="Presentación">
              <option v-for="p in presentaciones" :key="p.id" :value="p.id">{{ nombrePresentacion(p) }}</option>
            </select>
          </div>
          <div class="col-2 col-md-1"><button type="button" class="btn btn-outline-danger" aria-label="Quitar" @click="reparto.splice(i, 1)"><i class="zmdi zmdi-close" /></button></div>
        </div>
        <button type="button" class="btn btn-link px-0" @click="agregarFila"><i class="zmdi zmdi-plus mr-1" />Otra fecha</button>
        <div :class="repartido > datos.sinFecha ? 'text-danger font-weight-bold' : 'text-muted'" class="small">
          Reparte {{ fmt(repartido) }} de {{ fmt(datos.sinFecha) }} sin fecha
        </div>
      </form>
    </template>
    <template v-if="reparto.length" #pie>
      <button class="btn btn-danger" @click="reparto = []">Cancelar</button>
      <button class="btn btn-success" form="form-reparto" :disabled="guardando">Guardar lotes</button>
    </template>
  </Modal>
</template>
