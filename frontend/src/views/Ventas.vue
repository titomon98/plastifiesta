<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api, avisos, esAdmin, esEncargado } from '../api.js'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { dmy, fecha, hoy, nombrePresentacion, nombreProducto, q } from '../formato.js'

const filtro = reactive({ desde: hoy(), hasta: hoy(), page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const detalle = ref(null)

async function cargar() {
  try {
    lista.value = await api('/ventas', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}

async function ver(id) {
  try {
    detalle.value = await api(`/ventas/${id}`)
  } catch (e) {
    avisos.error(e)
  }
}

async function anular(v) {
  if (!(await avisos.confirmar(`¿Anular la venta #${v.id}?`, 'La mercadería regresa al inventario de la ubicación.'))) return
  try {
    detalle.value = await api(`/ventas/${v.id}/anular`, { method: 'PATCH' })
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
        <div class="col-auto ml-md-auto"><RouterLink to="/venta" class="btn btn-primary"><i class="zmdi zmdi-plus mr-1" />Nueva venta</RouterLink></div>
      </form>
      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead><tr><th>#</th><th>Fecha</th><th>Cliente</th><th>Vendedor</th><th>Ubicación</th><th class="text-right">Total</th><th>Estado</th><th /></tr></thead>
          <tbody>
            <tr v-for="v in lista.data" :key="v.id">
              <td>{{ v.id }}</td>
              <td class="text-nowrap">{{ fecha(v.fecha) }}</td>
              <td>{{ v.cliente?.nombre ?? 'Consumidor final' }} <small class="text-muted">{{ v.nit }}</small></td>
              <td>{{ v.usuario.nombre }}</td>
              <td>{{ v.ubicacion.nombre }}</td>
              <td class="text-right">{{ q(v.total) }}</td>
              <td>
                <span class="badge" :class="v.estado === 'activa' ? 'badge-success' : 'badge-danger'">{{ v.estado }}</span>
                <span v-if="v.tipoPago === 'credito'" class="badge ml-1" :class="Number(v.saldo) > 0 ? 'badge-warning' : 'badge-info'" :title="`Saldo ${q(v.saldo)}`">crédito</span>
              </td>
              <td class="text-right text-nowrap">
                <button class="btn btn-sm btn-outline-primary mr-1" title="Ver" @click="ver(v.id)"><i class="zmdi zmdi-eye" /></button>
                <a class="btn btn-sm btn-outline-primary" title="Imprimir" :href="`/comprobante/${v.id}`" target="_blank"><i class="zmdi zmdi-print" /></a>
              </td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="8" class="text-center text-muted py-4">Sin ventas en el período</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <Modal v-if="detalle" :titulo="`Venta #${detalle.id}`" tamano="modal-lg" @cerrar="detalle = null">
    <p class="mb-2">
      {{ fecha(detalle.fecha) }} · {{ detalle.cliente?.nombre ?? 'Consumidor final' }} (NIT {{ detalle.nit }}) · Vendedor: {{ detalle.usuario.nombre }}
      <span v-if="detalle.estado === 'anulada'" class="badge badge-danger ml-1">Anulada</span>
      <span v-if="detalle.tipoPago === 'credito'" class="d-block small mt-1">
        Al crédito · paga el {{ dmy(detalle.fechaPago) }} · Saldo <b>{{ q(detalle.saldo) }}</b>
        <RouterLink v-if="detalle.clienteId" :to="{ path: '/creditos', query: { cliente: detalle.clienteId } }">Ver estado de cuenta</RouterLink>
      </span>
    </p>
    <table v-tarjetas class="table">
      <thead><tr><th>Producto</th><th>Precio</th><th class="text-right">Cant.</th><th class="text-right">P. unit.</th><th class="text-right">Subtotal</th></tr></thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id">
          <td>{{ nombreProducto(d.producto) }} · {{ nombrePresentacion(d.presentacion) }}</td>
          <td>
            <span class="text-capitalize">{{ d.tipoPrecio }}</span>
            <span v-if="d.precioLista !== d.precioUnitario" class="badge badge-warning ml-1" :title="`Precio de lista ${q(d.precioLista)}`">ajustado</span>
          </td>
          <td class="text-right">{{ d.cantidad }}</td>
          <td class="text-right">
            {{ q(d.precioUnitario) }}
            <small v-if="d.precioLista !== d.precioUnitario" class="d-block text-muted"><s>{{ q(d.precioLista) }}</s></small>
          </td>
          <td class="text-right">{{ q(d.subtotal) }}</td>
        </tr>
      </tbody>
      <tfoot><tr><th colspan="4" class="text-right">Total</th><th class="text-right">{{ q(detalle.total) }}</th></tr></tfoot>
    </table>
    <template #pie>
      <button v-if="esAdmin() && detalle.estado === 'activa'" class="btn btn-outline-danger mr-auto" @click="anular(detalle)">Anular venta</button>
      <RouterLink v-if="esEncargado() && detalle.estado === 'activa'" :to="{ path: '/devoluciones', query: { venta: detalle.id } }" class="btn btn-outline-warning">Devolución</RouterLink>
      <a class="btn btn-primary" :href="`/comprobante/${detalle.id}`" target="_blank"><i class="zmdi zmdi-print mr-1" />Imprimir</a>
    </template>
  </Modal>
</template>
