<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api, avisos, esAdmin, uuid } from '../api.js'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { centavos, deCentavos, dmy, fecha, hoy, nombrePresentacion, nombreProducto, q } from '../formato.js'

const filtro = reactive({ desde: '', hasta: '', page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const proveedores = ref([])
const ubicaciones = ref([])
const nueva = ref(null)
const detalle = ref(null)
const guardando = ref(false)
// El encargado registra el ingreso de mercadería sin ver ni escribir costos (el backend tampoco se los envía).
const admin = esAdmin()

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
  // p es una presentación: "2 fardos" a tanto el fardo. El sistema convierte a unidad base.
  if (nueva.value.lineas.some((l) => l.presentacion.id === p.id)) return
  if (!admin) return nueva.value.lineas.push({ presentacion: p, cantidad: 1 })
  const conCosto = await api(`/productos/${p.productoId}`) // el costo solo llega al administrador
  nueva.value.lineas.push({ presentacion: p, cantidad: 1, costoUnitario: (Number(conCosto.costo) * p.unidades).toFixed(2) })
}

// Productos con vencimiento: cada línea lleva la fecha (y el lote, si trae) para las alertas.
const conVencimiento = computed(() => nueva.value?.lineas.some((l) => l.presentacion.producto.tieneVencimiento))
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
        detalles: n.lineas.map((l) => ({
          presentacionId: l.presentacion.id,
          cantidad: l.cantidad,
          costoUnitario: admin ? Number(l.costoUnitario || 0).toFixed(2) : undefined,
          vencimiento: l.vencimiento || undefined,
          lote: l.lote || undefined,
        })),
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
    <div class="body">
      <form class="row g-2 align-items-end mb-3" @submit.prevent="(filtro.page = 1), cargar()">
        <div class="col-6 col-md-3"><label class="form-label small mb-1">Desde</label><input v-model="filtro.desde" type="date" class="form-control" /></div>
        <div class="col-6 col-md-3"><label class="form-label small mb-1">Hasta</label><input v-model="filtro.hasta" type="date" class="form-control" /></div>
        <div class="col-auto"><button class="btn btn-outline-primary"><i class="zmdi zmdi-search mr-1" />Filtrar</button></div>
        <div class="col-auto ml-md-auto"><button type="button" class="btn btn-primary" @click="abrirNueva"><i class="zmdi zmdi-plus mr-1" />Nueva compra</button></div>
      </form>
      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead><tr><th>#</th><th>Fecha</th><th>Proveedor</th><th>Documento</th><th>Ubicación</th><th v-if="admin" class="text-right">Total</th><th>Estado</th><th /></tr></thead>
          <tbody>
            <tr v-for="c in lista.data" :key="c.id">
              <td>{{ c.id }}</td>
              <td>{{ fecha(c.fecha) }}</td>
              <td>{{ c.proveedor.empresa }}</td>
              <td>{{ c.numeroDocumento }}</td>
              <td>{{ c.ubicacion.nombre }}</td>
              <td v-if="admin" class="text-right">{{ q(c.total) }}</td>
              <td><span class="badge" :class="c.estado === 'activa' ? 'badge-success' : 'badge-danger'">{{ c.estado }}</span></td>
              <td class="text-right"><button class="btn btn-sm btn-outline-primary" @click="ver(c.id)"><i class="zmdi zmdi-eye" /></button></td>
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
        <select v-model="nueva.proveedorId" class="form-control" required>
          <option v-for="p in proveedores" :key="p.id" :value="p.id">{{ p.empresa }}</option>
        </select>
      </div>
      <div class="col-md-4">
        <label class="form-label">Ingresa a *</label>
        <select v-model="nueva.ubicacionId" class="form-control" required>
          <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
        </select>
      </div>
      <div class="col-md-4"><label class="form-label">No. de factura / documento</label><input v-model.trim="nueva.numeroDocumento" class="form-control" /></div>
      <div class="col-12"><label class="form-label">Observaciones</label><input v-model.trim="nueva.descripcion" class="form-control" /></div>
      <div class="col-12"><BuscadorProducto @elegir="agregar" /></div>
      <div class="col-12 table-responsive">
        <table v-tarjetas class="table align-middle">
          <thead><tr><th>Producto</th><th style="width: 120px">Cantidad</th><th v-if="conVencimiento" style="width: 170px">Vence / lote</th><template v-if="admin"><th style="width: 170px">Costo c/u</th><th class="text-right">Subtotal</th></template><th /></tr></thead>
          <tbody>
            <tr v-for="(l, i) in nueva.lineas" :key="l.presentacion.id">
              <td>
                {{ nombreProducto(l.presentacion.producto) }} · <b>{{ nombrePresentacion(l.presentacion) }}</b>
                <small class="d-block text-muted">= {{ (l.presentacion.unidades * (l.cantidad || 0)).toLocaleString('es-GT') }} {{ l.presentacion.producto.unidadBase }}</small>
              </td>
              <td><input v-model.number="l.cantidad" type="number" min="1" step="1" class="form-control" required /></td>
              <td v-if="conVencimiento">
                <template v-if="l.presentacion.producto.tieneVencimiento">
                  <input v-model="l.vencimiento" type="date" :min="hoy()" class="form-control" aria-label="Fecha de vencimiento" required />
                  <input v-model.trim="l.lote" class="form-control form-control-sm mt-1" maxlength="40" placeholder="No. de lote (opcional)" aria-label="Número de lote" />
                </template>
              </td>
              <template v-if="admin">
                <td><div class="input-group"><div class="input-group-prepend"><span class="input-group-text">Q</span></div><input v-model="l.costoUnitario" type="number" min="0" step="0.01" class="form-control" required /></div></td>
                <td class="text-right">{{ q(deCentavos(centavos(l.costoUnitario) * (l.cantidad || 0))) }}</td>
              </template>
              <td><button type="button" class="btn btn-sm btn-outline-danger" @click="nueva.lineas.splice(i, 1)"><i class="zmdi zmdi-close" /></button></td>
            </tr>
          </tbody>
          <tfoot v-if="admin"><tr><th :colspan="conVencimiento ? 4 : 3" class="text-right">Total</th><th class="text-right">{{ q(deCentavos(totalNueva)) }}</th><th /></tr></tfoot>
        </table>
      </div>
    </form>
    <template #pie>
      <button class="btn btn-danger" @click="nueva = null">Cancelar</button>
      <button class="btn btn-success" form="form-compra" :disabled="guardando">{{ admin ? 'Registrar compra' : 'Registrar ingreso' }}</button>
    </template>
  </Modal>

  <Modal v-if="detalle" :titulo="`Compra #${detalle.id}`" tamano="modal-lg" @cerrar="detalle = null">
    <p>
      {{ fecha(detalle.fecha) }} · {{ detalle.proveedor.empresa }} · Doc. {{ detalle.numeroDocumento ?? '—' }} · Ingresó a {{ detalle.ubicacion.nombre }}
      <span v-if="detalle.estado === 'anulada'" class="badge badge-danger ml-1">Anulada</span>
    </p>
    <table v-tarjetas class="table">
      <thead><tr><th>Producto</th><th class="text-right">Cant.</th><template v-if="admin"><th class="text-right">Costo</th><th class="text-right">Subtotal</th></template></tr></thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id">
          <td>
            {{ nombreProducto(d.producto) }} · {{ nombrePresentacion(d.presentacion) }}
            <small v-if="d.vencimiento" class="d-block text-muted">Vence {{ dmy(d.vencimiento) }}<template v-if="d.lote"> · lote {{ d.lote }}</template></small>
          </td><td class="text-right">{{ d.cantidad }}</td>
          <template v-if="admin"><td class="text-right">{{ q(d.costoUnitario) }}</td><td class="text-right">{{ q(d.subtotal) }}</td></template>
        </tr>
      </tbody>
      <tfoot v-if="admin"><tr><th colspan="3" class="text-right">Total</th><th class="text-right">{{ q(detalle.total) }}</th></tr></tfoot>
    </table>
    <template #pie>
      <button v-if="admin && detalle.estado === 'activa'" class="btn btn-outline-danger" @click="anular(detalle)">Anular compra</button>
    </template>
  </Modal>
</template>
