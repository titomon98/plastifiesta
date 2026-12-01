<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api, avisos, esAdmin } from '../api.js'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { nombreProducto } from '../formato.js'

const ubicaciones = ref([])
const filtro = reactive({ ubicacionId: '', q: '', page: 1, limit: 30 })
const lista = ref({ data: [], total: 0 })
const ajuste = ref(null)

async function cargar() {
  try {
    lista.value = await api('/existencias', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}

function abrirAjuste(fila) {
  ajuste.value = fila
    ? { producto: fila.producto, ubicacionId: fila.ubicacionId, cantidad: fila.cantidad, motivo: '' }
    : { producto: null, ubicacionId: filtro.ubicacionId || ubicaciones.value[0]?.id, cantidad: 0, motivo: 'Inventario inicial' }
}

async function guardarAjuste() {
  const a = ajuste.value
  if (!a.producto) return avisos.error('Elija un producto')
  try {
    const r = await api('/existencias/ajuste', {
      method: 'POST',
      body: { productoId: a.producto.id, ubicacionId: a.ubicacionId, cantidad: a.cantidad, motivo: a.motivo },
    })
    ajuste.value = null
    avisos.ok(r.diferencia ? `Ajuste registrado (${r.diferencia > 0 ? '+' : ''}${r.diferencia})` : 'Sin diferencia')
    cargar()
  } catch (e) {
    avisos.error(e)
  }
}

onMounted(async () => {
  ubicaciones.value = await api('/ubicaciones/select').catch(() => [])
  cargar()
})
</script>

<template>
  <div class="card">
    <div class="body">
      <form class="row g-2 align-items-center mb-3" @submit.prevent="(filtro.page = 1), cargar()">
        <div class="col-12 col-md-3">
          <select v-model="filtro.ubicacionId" class="form-control" @change="(filtro.page = 1), cargar()">
            <option value="">Todas las ubicaciones</option>
            <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
          </select>
        </div>
        <div class="col-12 col-md-5">
          <div class="input-group">
            <input v-model="filtro.q" class="form-control" placeholder="Producto, marca o código" />
            <div class="input-group-append"><button class="btn btn-outline-primary"><i class="zmdi zmdi-search" /></button></div>
          </div>
        </div>
        <div v-if="esAdmin()" class="col-auto ml-md-auto">
          <button type="button" class="btn btn-primary" @click="abrirAjuste(null)"><i class="zmdi zmdi-assignment-check mr-1" />Conteo / ajuste</button>
        </div>
      </form>
      <div class="table-responsive">
        <table class="table table-hover c_table theme-color align-middle">
          <thead><tr><th>Código</th><th>Producto</th><th>Ubicación</th><th class="text-right">Existencia (unidades)</th><th v-if="esAdmin()" /></tr></thead>
          <tbody>
            <tr v-for="e in lista.data" :key="e.id">
              <td>{{ e.producto.codigo }}</td>
              <td>{{ nombreProducto(e.producto) }}</td>
              <td>{{ e.ubicacion.nombre }}</td>
              <td class="text-right font-weight-bold" :class="{ 'text-danger': e.cantidad <= 0 }">{{ e.cantidad.toLocaleString('es-GT') }}</td>
              <td v-if="esAdmin()" class="text-right">
                <button class="btn btn-sm btn-outline-primary" title="Ajustar" @click="abrirAjuste(e)"><i class="zmdi zmdi-edit" /></button>
              </td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="5" class="text-center text-muted py-4">Sin existencias registradas</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <Modal v-if="ajuste" titulo="Conteo físico / ajuste" @cerrar="ajuste = null">
    <form id="form-ajuste" class="row g-3" @submit.prevent="guardarAjuste">
      <div class="col-12">
        <label class="form-label">Producto</label>
        <div v-if="ajuste.producto" class="d-flex justify-content-between align-items-center border rounded p-2">
          {{ nombreProducto(ajuste.producto) }}
          <button type="button" class="btn btn-sm btn-link" @click="ajuste.producto = null">Cambiar</button>
        </div>
        <BuscadorProducto v-else @elegir="(p) => (ajuste.producto = p)" />
      </div>
      <div class="col-6">
        <label class="form-label">Ubicación</label>
        <select v-model="ajuste.ubicacionId" class="form-control" required>
          <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
        </select>
      </div>
      <div class="col-6">
        <label class="form-label">Cantidad contada (unidades)</label>
        <input v-model.number="ajuste.cantidad" type="number" min="0" step="1" class="form-control" required />
      </div>
      <div class="col-12">
        <label class="form-label">Motivo</label>
        <input v-model.trim="ajuste.motivo" class="form-control" minlength="3" required />
        <div class="form-text">Se registra un movimiento por la diferencia; la existencia nunca se edita sin dejar rastro.</div>
      </div>
    </form>
    <template #pie>
      <button class="btn btn-secondary" @click="ajuste = null">Cancelar</button>
      <button class="btn btn-primary" form="form-ajuste">Registrar</button>
    </template>
  </Modal>
</template>
