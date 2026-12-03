<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api, avisos } from '../api.js'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { fecha, nombrePresentacion, nombreProducto } from '../formato.js'

const filtro = reactive({ page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const ubicaciones = ref([])
const nuevo = ref(null)
const detalle = ref(null)
const ESTADO = { pendiente: 'badge-warning', recibido: 'badge-success', anulado: 'badge-danger' }

async function cargar() {
  try {
    lista.value = await api('/traslados', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}

function abrirNuevo() {
  nuevo.value = { origenId: ubicaciones.value[0]?.id, destinoId: ubicaciones.value[1]?.id, descripcion: '', lineas: [] }
}

function agregar(p) {
  if (!nuevo.value.lineas.some((l) => l.presentacion.id === p.id)) nuevo.value.lineas.push({ presentacion: p, cantidad: 1 })
}

async function guardar() {
  const n = nuevo.value
  if (!n.lineas.length) return avisos.error('Agregue al menos un producto')
  try {
    await api('/traslados', {
      method: 'POST',
      body: {
        origenId: n.origenId,
        destinoId: n.destinoId,
        descripcion: n.descripcion || undefined,
        detalles: n.lineas.map((l) => ({ presentacionId: l.presentacion.id, cantidad: l.cantidad })),
      },
    })
    nuevo.value = null
    avisos.ok('Traslado creado (pendiente de recibir)')
    cargar()
  } catch (e) {
    avisos.error(e)
  }
}

async function ver(id) {
  try {
    const t = await api(`/traslados/${id}`)
    t.detalles.forEach((d) => (d.llego = d.cantidadRecibida ?? d.cantidad))
    detalle.value = t
  } catch (e) {
    avisos.error(e)
  }
}

async function recibir() {
  const t = detalle.value
  if (!(await avisos.confirmar('¿Confirmar recepción?', 'Se moverán las existencias del origen al destino.'))) return
  try {
    await api(`/traslados/${t.id}/recibir`, {
      method: 'PATCH',
      body: { recibidos: t.detalles.map((d) => ({ detalleId: d.id, cantidad: d.llego })) },
    })
    await ver(t.id)
    cargar()
  } catch (e) {
    avisos.error(e)
  }
}

async function anular() {
  if (!(await avisos.confirmar('¿Anular el traslado?'))) return
  try {
    await api(`/traslados/${detalle.value.id}/anular`, { method: 'PATCH' })
    detalle.value = null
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
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        <p class="text-muted small mb-0 mr-auto">El traslado se crea pendiente; las existencias se mueven al confirmar la recepción.</p>
        <button class="btn btn-primary text-nowrap" :disabled="ubicaciones.length < 2" :title="ubicaciones.length < 2 ? 'Se necesitan al menos dos ubicaciones activas' : ''" @click="abrirNuevo"><i class="zmdi zmdi-plus mr-1" />Nuevo traslado</button>
      </div>
      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead><tr><th>#</th><th>Fecha</th><th>Origen</th><th>Destino</th><th>Registró</th><th>Estado</th><th /></tr></thead>
          <tbody>
            <tr v-for="t in lista.data" :key="t.id">
              <td>{{ t.id }}</td><td class="text-nowrap">{{ fecha(t.fecha) }}</td>
              <td>{{ t.origen.nombre }}</td><td>{{ t.destino.nombre }}</td><td>{{ t.usuario.nombre }}</td>
              <td><span class="badge" :class="ESTADO[t.estado]">{{ t.estado }}</span></td>
              <td class="text-right"><button class="btn btn-sm btn-outline-primary" @click="ver(t.id)"><i class="zmdi zmdi-eye" /></button></td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="7" class="text-center text-muted py-4">Sin traslados</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <Modal v-if="nuevo" titulo="Nuevo traslado" tamano="modal-lg" @cerrar="nuevo = null">
    <form id="form-traslado" class="row g-3" @submit.prevent="guardar">
      <div class="col-6">
        <label class="form-label">Origen</label>
        <select v-model="nuevo.origenId" class="form-control" required>
          <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
        </select>
      </div>
      <div class="col-6">
        <label class="form-label">Destino</label>
        <select v-model="nuevo.destinoId" class="form-control" required>
          <option v-for="u in ubicaciones" :key="u.id" :value="u.id" :disabled="u.id === nuevo.origenId">{{ u.nombre }}</option>
        </select>
      </div>
      <div class="col-12"><input v-model.trim="nuevo.descripcion" class="form-control" placeholder="Observaciones" /></div>
      <div class="col-12"><BuscadorProducto :ubicacion-id="nuevo.origenId" @elegir="agregar" /></div>
      <div class="col-12">
        <table v-tarjetas class="table align-middle">
          <thead><tr><th>Producto</th><th>En origen</th><th style="width: 150px">Cantidad</th><th /></tr></thead>
          <tbody>
            <tr v-for="(l, i) in nuevo.lineas" :key="l.presentacion.id">
              <td>{{ nombreProducto(l.presentacion.producto) }} · <b>{{ nombrePresentacion(l.presentacion) }}</b></td>
              <td>{{ Math.floor(l.presentacion.existencia / l.presentacion.unidades).toLocaleString('es-GT') }}</td>
              <td><input v-model.number="l.cantidad" type="number" min="1" step="1" class="form-control" required /></td>
              <td><button type="button" class="btn btn-sm btn-outline-danger" @click="nuevo.lineas.splice(i, 1)"><i class="zmdi zmdi-close" /></button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </form>
    <template #pie>
      <button class="btn btn-danger" @click="nuevo = null">Cancelar</button>
      <button class="btn btn-success" form="form-traslado">Crear traslado</button>
    </template>
  </Modal>

  <Modal v-if="detalle" :titulo="`Traslado #${detalle.id}`" tamano="modal-lg" @cerrar="detalle = null">
    <p>
      {{ fecha(detalle.fecha) }} · {{ detalle.origen.nombre }} → {{ detalle.destino.nombre }}
      <span class="badge ml-1" :class="ESTADO[detalle.estado]">{{ detalle.estado }}</span>
      <span v-if="detalle.recibidoPor" class="small text-muted d-block">Recibió {{ detalle.recibidoPor.nombre }} el {{ fecha(detalle.fechaRecibido) }}</span>
    </p>
    <table v-tarjetas class="table align-middle">
      <thead><tr><th>Producto</th><th class="text-right">Enviado</th><th style="width: 150px">Recibido</th></tr></thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id">
          <td>{{ nombreProducto(d.producto) }} · {{ nombrePresentacion(d.presentacion) }}</td>
          <td class="text-right">{{ d.cantidad }}</td>
          <td>
            <input v-if="detalle.estado === 'pendiente'" v-model.number="d.llego" type="number" min="0" :max="d.cantidad" class="form-control" />
            <span v-else>{{ d.cantidadRecibida ?? '—' }}</span>
          </td>
        </tr>
      </tbody>
    </table>
    <template v-if="detalle.estado === 'pendiente'" #pie>
      <button class="btn btn-outline-danger mr-auto" @click="anular">Anular</button>
      <button class="btn btn-success" @click="recibir"><i class="zmdi zmdi-check-all mr-1" />Confirmar recepción</button>
    </template>
  </Modal>
</template>
