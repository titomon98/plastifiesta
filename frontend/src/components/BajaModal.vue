<script setup>
// Baja manual por vencimiento o daño. En productos con vencimiento se elige el lote. Se descuenta una sola vez.
import { computed, onMounted, ref, watch } from 'vue'
import { api, avisos, uuid } from '../api.js'
import { desglose, dmy, nombrePresentacion, nombreProducto } from '../formato.js'
import BuscadorProducto from './BuscadorProducto.vue'
import Modal from './Modal.vue'

/** inicial: { producto, ubicacionId, loteId, motivo } para dar de baja un lote desde Vencimientos. */
const props = defineProps({ inicial: Object })
const emit = defineEmits(['cerrar', 'listo'])
const ubicaciones = ref([])
const proveedores = ref([])
const b = ref({ clave: uuid(), producto: null, presentacionId: null, ubicacionId: null, loteId: undefined, cantidad: 1, motivo: 'vencido', observaciones: '' })
const lotes = ref(null)
const guardando = ref(false)

const presentacion = computed(() => b.value.producto?.presentaciones.find((p) => p.id === b.value.presentacionId))
const unidades = computed(() => (presentacion.value?.unidades ?? 0) * (b.value.cantidad || 0))
const fmt = (n) => desglose(n, b.value.producto.presentaciones, b.value.producto.unidadBase)
const disponible = computed(() => {
  if (!lotes.value) return null
  return b.value.loteId === null ? lotes.value.sinFecha : lotes.value.lotes.find((l) => l.id === b.value.loteId)?.cantidad ?? 0
})

function usarProducto(producto, presentacionId) {
  b.value.producto = producto
  b.value.presentacionId = presentacionId ?? [...producto.presentaciones].sort((x, y) => x.unidades - y.unidades)[0]?.id
}
async function elegir(p) {
  try {
    usarProducto(await api(`/productos/${p.productoId}`), p.id)
  } catch (e) {
    avisos.error(e)
  }
}

// En productos con vencimiento: lotes de la ubicación elegida (el que vence antes, por defecto).
watch(
  () => [b.value.producto?.id, b.value.ubicacionId],
  async ([productoId, ubicacionId]) => {
    lotes.value = null
    if (!productoId || !ubicacionId || !b.value.producto.tieneVencimiento) return (b.value.loteId = undefined)
    lotes.value = await api('/lotes', { query: { productoId, ubicacionId } }).catch(() => null)
    const sigue = lotes.value?.lotes.some((l) => l.id === b.value.loteId) || (b.value.loteId === null && lotes.value?.sinFecha > 0)
    if (!sigue) b.value.loteId = lotes.value?.lotes[0]?.id ?? (lotes.value?.sinFecha > 0 ? null : undefined)
  },
)

async function guardar() {
  const x = b.value
  if (!x.producto) return avisos.error('Elija un producto')
  if (x.producto.tieneVencimiento && x.loteId === undefined) return avisos.error('No hay existencia en esa ubicación')
  if (disponible.value != null && unidades.value > disponible.value) return avisos.error('El lote no tiene esa cantidad')
  guardando.value = true
  try {
    await api('/bajas', {
      method: 'POST',
      body: {
        clave: x.clave,
        presentacionId: x.presentacionId,
        ubicacionId: x.ubicacionId,
        loteId: x.producto.tieneVencimiento ? x.loteId : undefined,
        cantidad: x.cantidad,
        motivo: x.motivo,
        proveedorId: x.motivo === 'proveedor' ? x.proveedorId : undefined,
        observaciones: x.observaciones || undefined,
      },
    })
    avisos.ok('Baja registrada')
    emit('listo')
  } catch (e) {
    avisos.error(e)
  } finally {
    guardando.value = false
  }
}

onMounted(async () => {
  ;[ubicaciones.value, proveedores.value] = await Promise.all([api('/ubicaciones/select').catch(() => []), api('/proveedores/select').catch(() => [])])
  const i = props.inicial ?? {}
  b.value.ubicacionId = i.ubicacionId ?? ubicaciones.value[0]?.id
  if (i.motivo) b.value.motivo = i.motivo
  if (i.loteId !== undefined) b.value.loteId = i.loteId
  if (i.producto) usarProducto(i.producto)
})
</script>

<template>
  <Modal titulo="Baja o devolución a proveedor" @cerrar="emit('cerrar')">
    <form id="form-baja" class="row g-3" @submit.prevent="guardar">
      <div class="col-12">
        <label class="form-label">Producto</label>
        <div v-if="b.producto" class="d-flex justify-content-between align-items-center border rounded p-2">
          {{ nombreProducto(b.producto) }}
          <button v-if="!inicial?.producto" type="button" class="btn btn-sm btn-link" @click="b.producto = null">Cambiar</button>
        </div>
        <BuscadorProducto v-else :ubicacion-id="b.ubicacionId" @elegir="elegir" />
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label">Ubicación</label>
        <select v-model="b.ubicacionId" class="form-control" required>
          <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
        </select>
      </div>
      <div class="col-12 col-md-6">
        <label class="form-label">Motivo</label>
        <select v-model="b.motivo" class="form-control">
          <option value="vencido">Vencido</option>
          <option value="danado">Dañado</option>
          <option value="proveedor">Devolución a proveedor</option>
        </select>
      </div>
      <div v-if="b.motivo === 'proveedor'" class="col-12">
        <label class="form-label">Proveedor</label>
        <select v-model="b.proveedorId" class="form-control" required>
          <option v-for="p in proveedores" :key="p.id" :value="p.id">{{ p.empresa }}</option>
        </select>
      </div>
      <div v-if="b.producto?.tieneVencimiento" class="col-12">
        <label class="form-label">Lote</label>
        <select v-model="b.loteId" class="form-control" required>
          <option v-for="l in lotes?.lotes ?? []" :key="l.id" :value="l.id">Vence {{ dmy(l.vencimiento) }}{{ l.codigo ? ` · lote ${l.codigo}` : '' }} · quedan {{ fmt(l.cantidad) }}</option>
          <option v-if="lotes?.sinFecha > 0" :value="null">Sin fecha · quedan {{ fmt(lotes.sinFecha) }}</option>
        </select>
      </div>
      <template v-if="b.producto">
        <div class="col-5">
          <label class="form-label">Cantidad</label>
          <input v-model.number="b.cantidad" type="number" min="1" step="1" class="form-control" required />
        </div>
        <div class="col-7">
          <label class="form-label">Presentación</label>
          <select v-model="b.presentacionId" class="form-control">
            <option v-for="p in b.producto.presentaciones" :key="p.id" :value="p.id">{{ nombrePresentacion(p) }}</option>
          </select>
        </div>
        <div class="col-12 small" :class="disponible != null && unidades > disponible ? 'text-danger font-weight-bold' : 'text-muted'">
          Se descuentan {{ unidades.toLocaleString('es-GT') }} {{ b.producto.unidadBase }}
        </div>
      </template>
      <div class="col-12">
        <label class="form-label">Observaciones</label>
        <input v-model.trim="b.observaciones" class="form-control" maxlength="255" />
      </div>
    </form>
    <template #pie>
      <button class="btn btn-danger" @click="emit('cerrar')">Cancelar</button>
      <button class="btn btn-success" form="form-baja" :disabled="guardando || !b.producto">Registrar baja</button>
    </template>
  </Modal>
</template>
