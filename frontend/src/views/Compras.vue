<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api, avisos, uuid } from '../api.js'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { centavos, deCentavos, fecha, nombreProducto, q } from '../formato.js'

const filtro = reactive({ desde: '', hasta: '', page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const proveedores = ref([])
const ubicaciones = ref([])
const nueva = ref(null)
const detalle = ref(null)
const guardando = ref(false)

async function cargar() {
  try {
    lista.value = await api('/compras', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}

async function abrirNueva() {
  ;[proveedores.value, ubicaciones.value] = await Promise.all([api('/proveedores/select'), api('/ubicaciones/select')])
  nueva.value = { clave: uuid(), proveedorId: '', ubicacionId: ubicaciones.value[0]?.id, numeroDocumento: '', descripcion: '', lineas: [] }
}

async function agregar(p) {
  if (nueva.value.lineas.some((l) => l.producto.id === p.id)) return
  const conCosto = await api(`/productos/${p.id}`) // el costo solo llega al administrador
  nueva.value.lineas.push({ producto: p, cantidad: 1, costoUnitario: conCosto.costo })
}

const totalNueva = computed(() => nueva.value?.lineas.reduce((a, l) => a + centavos(l.costoUnitario) * (l.cantidad || 0), 0) ?? 0)

async function guardar() {
  const n = nueva.value
  if (!n.lineas.length) return avisos.error('Agregue al menos un producto')
  guardando.value = true
  try {
    await api('/compras', {
      method: 'POST',
      body: {
        clave: n.clave,
        proveedorId: n.proveedorId,
        ubicacionId: n.ubicacionId,
        numeroDocumento: n.numeroDocumento || undefined,
        descripcion: n.descripcion || undefined,
        detalles: n.lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad, costoUnitario: Number(l.costoUnitario || 0).toFixed(2) })),
      },
    })
    nueva.value = null
    avisos.ok('Compra registrada')
    cargar()
  } catch (e) {
    avisos.error(e)
  } finally {
    guardando.value = false
  }
}

async function ver(id) {
  detalle.value = await api(`/compras/${id}`).catch((e) => avisos.error(e) && null)
}

async function anular(c) {
  if (!(await avisos.confirmar(`¿Anular la compra #${c.id}?`, 'Se descontará la mercadería que ingresó.'))) return
  try {
    detalle.value = await api(`/compras/${c.id}/anular`, { method: 'PATCH' })
    cargar()
  } catch (e) {
    avisos.error(e)
  }
}

onMounted(cargar)
</script>

<template>
  <div class="card">
    <div class="card-body">
      <form class="row g-2 align-items-end mb-3" @submit.prevent="(filtro.page = 1), cargar()">
        <div class="col-6 col-md-3"><label class="form-label small mb-1">Desde</label><input v-model="filtro.desde" type="date" class="form-control" /></div>
        <div class="col-6 col-md-3"><label class="form-label small mb-1">Hasta</label><input v-model="filtro.hasta" type="date" class="form-control" /></div>
        <div class="col-auto"><button class="btn btn-outline-primary"><i class="bi bi-search me-1" />Filtrar</button></div>
        <div class="col-auto ms-md-auto"><button type="button" class="btn btn-primary" @click="abrirNueva"><i class="bi bi-plus-lg me-1" />Nueva compra</button></div>
      </form>
      <div class="table-responsive">
        <table class="table table-hover align-middle">
          <thead><tr><th>#</th><th>Fecha</th><th>Proveedor</th><th>Documento</th><th>Ubicación</th><th class="text-end">Total</th><th>Estado</th><th /></tr></thead>
          <tbody>
            <tr v-for="c in lista.data" :key="c.id">
              <td>{{ c.id }}</td>
              <td class="text-nowrap">{{ fecha(c.fecha) }}</td>
              <td>{{ c.proveedor.empresa }}</td>
              <td>{{ c.numeroDocumento }}</td>
              <td>{{ c.ubicacion.nombre }}</td>
              <td class="text-end">{{ q(c.total) }}</td>
              <td><span class="badge" :class="c.estado === 'activa' ? 'text-bg-success' : 'text-bg-danger'">{{ c.estado }}</span></td>
              <td class="text-end"><button class="btn btn-sm btn-outline-primary" @click="ver(c.id)"><i class="bi bi-eye" /></button></td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="8" class="text-center text-muted py-4">Sin compras</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <Modal v-if="nueva" titulo="Nueva compra" tamano="modal-xl" @cerrar="nueva = null">
    <form id="form-compra" class="row g-3" @submit.prevent="guardar">
      <div class="col-md-4">
        <label class="form-label">Proveedor *</label>
        <select v-model="nueva.proveedorId" class="form-select" required>
          <option v-for="p in proveedores" :key="p.id" :value="p.id">{{ p.empresa }}</option>
        </select>
      </div>
      <div class="col-md-4">
        <label class="form-label">Ingresa a *</label>
        <select v-model="nueva.ubicacionId" class="form-select" required>
          <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
        </select>
      </div>
      <div class="col-md-4"><label class="form-label">No. de factura / documento</label><input v-model.trim="nueva.numeroDocumento" class="form-control" /></div>
      <div class="col-12"><label class="form-label">Observaciones</label><input v-model.trim="nueva.descripcion" class="form-control" /></div>
      <div class="col-12"><BuscadorProducto @elegir="agregar" /></div>
      <div class="col-12 table-responsive">
        <table class="table align-middle">
          <thead><tr><th>Producto</th><th style="width: 140px">Cantidad (unidades)</th><th style="width: 170px">Costo unitario</th><th class="text-end">Subtotal</th><th /></tr></thead>
          <tbody>
            <tr v-for="(l, i) in nueva.lineas" :key="l.producto.id">
              <td>{{ nombreProducto(l.producto) }}</td>
              <td><input v-model.number="l.cantidad" type="number" min="1" step="1" class="form-control" required /></td>
              <td><div class="input-group"><span class="input-group-text">Q</span><input v-model="l.costoUnitario" type="number" min="0" step="0.01" class="form-control" required /></div></td>
              <td class="text-end">{{ q(deCentavos(centavos(l.costoUnitario) * (l.cantidad || 0))) }}</td>
              <td><button type="button" class="btn btn-sm btn-outline-danger" @click="nueva.lineas.splice(i, 1)"><i class="bi bi-x-lg" /></button></td>
            </tr>
          </tbody>
          <tfoot><tr><th colspan="3" class="text-end">Total</th><th class="text-end">{{ q(deCentavos(totalNueva)) }}</th><th /></tr></tfoot>
        </table>
      </div>
    </form>
    <template #pie>
      <button class="btn btn-secondary" @click="nueva = null">Cancelar</button>
      <button class="btn btn-primary" form="form-compra" :disabled="guardando">Registrar compra</button>
    </template>
  </Modal>

  <Modal v-if="detalle" :titulo="`Compra #${detalle.id}`" tamano="modal-lg" @cerrar="detalle = null">
    <p>
      {{ fecha(detalle.fecha) }} · {{ detalle.proveedor.empresa }} · Doc. {{ detalle.numeroDocumento ?? '—' }} · Ingresó a {{ detalle.ubicacion.nombre }}
      <span v-if="detalle.estado === 'anulada'" class="badge text-bg-danger ms-1">Anulada</span>
    </p>
    <table class="table">
      <thead><tr><th>Producto</th><th class="text-end">Cant.</th><th class="text-end">Costo</th><th class="text-end">Subtotal</th></tr></thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id">
          <td>{{ nombreProducto(d.producto) }}</td><td class="text-end">{{ d.cantidad }}</td>
          <td class="text-end">{{ q(d.costoUnitario) }}</td><td class="text-end">{{ q(d.subtotal) }}</td>
        </tr>
      </tbody>
      <tfoot><tr><th colspan="3" class="text-end">Total</th><th class="text-end">{{ q(detalle.total) }}</th></tr></tfoot>
    </table>
    <template #pie>
      <button v-if="detalle.estado === 'activa'" class="btn btn-outline-danger" @click="anular(detalle)">Anular compra</button>
    </template>
  </Modal>
</template>
