<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api, avisos, esAdmin, esEncargado } from '../api.js'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import LotesModal from '../components/LotesModal.vue'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { desglose, nombrePresentacion, nombreProducto } from '../formato.js'

const ubicaciones = ref([])
const filtro = reactive({ ubicacionId: '', q: useRoute().query.q ?? '', page: 1, limit: 30 })
const lista = ref({ data: [], total: 0 })
const ajuste = ref(null)
const lotesDe = ref(null) // fila de existencia cuyos lotes se están viendo

async function cargar() {
  try {
    lista.value = await api('/existencias', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}

// Conteo físico por presentación ("3 fardos + 4 tiras + 7 sueltas"); el sistema suma las unidades.
function elegirProducto(producto, unidades = 0) {
  const a = ajuste.value
  a.producto = producto
  a.conteo = {}
  let resto = unidades
  for (const pr of [...producto.presentaciones].sort((x, y) => y.unidades - x.unidades)) {
    a.conteo[pr.id] = Math.floor(resto / pr.unidades)
    resto -= a.conteo[pr.id] * pr.unidades
  }
  a.sueltas = resto
}

function abrirAjuste(fila) {
  ajuste.value = {
    producto: null,
    ubicacionId: fila?.ubicacionId ?? (filtro.ubicacionId || ubicaciones.value[0]?.id),
    motivo: fila ? '' : 'Inventario inicial',
  }
  if (fila) elegirProducto(fila.producto, fila.cantidad)
}

async function elegirDelBuscador(p) {
  try {
    elegirProducto(await api(`/productos/${p.productoId}`))
  } catch (e) {
    avisos.error(e)
  }
}

const contado = computed(() => {
  const a = ajuste.value
  if (!a?.producto) return 0
  return a.producto.presentaciones.reduce((s, pr) => s + pr.unidades * (a.conteo[pr.id] || 0), 0) + (a.sueltas || 0)
})

async function guardarAjuste() {
  const a = ajuste.value
  if (!a.producto) return avisos.error('Elija un producto')
  try {
    const r = await api('/existencias/ajuste', {
      method: 'POST',
      body: { productoId: a.producto.id, ubicacionId: a.ubicacionId, cantidad: contado.value, motivo: a.motivo },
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
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead><tr><th>Producto</th><th>Ubicación</th><th>Existencia</th><th v-if="esEncargado()" /></tr></thead>
          <tbody>
            <tr v-for="e in lista.data" :key="e.id">
              <td>{{ nombreProducto(e.producto) }}</td>
              <td>{{ e.ubicacion.nombre }}</td>
              <td :class="{ 'text-danger': e.cantidad < (e.producto.existenciaMinima || 1) }">
                <b>{{ desglose(e.cantidad, e.producto.presentaciones, e.producto.unidadBase) }}</b>
                <small class="d-block text-muted">{{ e.cantidad.toLocaleString('es-GT') }} {{ e.producto.unidadBase }}</small>
              </td>
              <td v-if="esEncargado()" class="text-right text-nowrap">
                <button v-if="e.producto.tieneVencimiento" class="btn btn-sm btn-outline-primary" title="Lotes y vencimientos" @click="lotesDe = e">
                  <i class="zmdi zmdi-calendar" />
                </button>
                <button v-if="esAdmin()" class="btn btn-sm btn-warning ml-1" title="Ajustar" @click="abrirAjuste(e)"><i class="zmdi zmdi-edit" /></button>
              </td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="4" class="text-center text-muted py-4">Sin existencias registradas</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <LotesModal v-if="lotesDe" :producto="lotesDe.producto" :ubicacion="lotesDe.ubicacion" @cerrar="lotesDe = null" />

  <Modal v-if="ajuste" titulo="Conteo físico / ajuste" @cerrar="ajuste = null">
    <form id="form-ajuste" class="row g-3" @submit.prevent="guardarAjuste">
      <div class="col-12">
        <label class="form-label">Producto</label>
        <div v-if="ajuste.producto" class="d-flex justify-content-between align-items-center border rounded p-2">
          {{ nombreProducto(ajuste.producto) }}
          <button type="button" class="btn btn-sm btn-link" @click="ajuste.producto = null">Cambiar</button>
        </div>
        <BuscadorProducto v-else @elegir="elegirDelBuscador" />
      </div>
      <div class="col-12">
        <label class="form-label">Ubicación</label>
        <select v-model="ajuste.ubicacionId" class="form-control" required>
          <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
        </select>
      </div>
      <template v-if="ajuste.producto">
        <div v-for="pr in ajuste.producto.presentaciones" :key="pr.id" class="col-6 col-md-4">
          <label class="form-label">{{ nombrePresentacion(pr) }}</label>
          <input v-model.number="ajuste.conteo[pr.id]" type="number" min="0" step="1" class="form-control" />
        </div>
        <div class="col-6 col-md-4">
          <label class="form-label">{{ ajuste.producto.unidadBase }} sueltas</label>
          <input v-model.number="ajuste.sueltas" type="number" min="0" step="1" class="form-control" />
        </div>
        <div class="col-12 font-weight-bold">Contado: {{ contado.toLocaleString('es-GT') }} {{ ajuste.producto.unidadBase }}</div>
      </template>
      <div class="col-12">
        <label class="form-label">Motivo</label>
        <input v-model.trim="ajuste.motivo" class="form-control" minlength="3" required />
        <div class="form-text">Se registra un movimiento por la diferencia; la existencia nunca se edita sin dejar rastro.</div>
      </div>
    </form>
    <template #pie>
      <button class="btn btn-danger" @click="ajuste = null">Cancelar</button>
      <button class="btn btn-success" form="form-ajuste">Registrar</button>
    </template>
  </Modal>
</template>
