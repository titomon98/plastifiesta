<script setup>
// Cotizaciones: lista, detalle, PDF, WhatsApp y convertir en venta (el inventario se descuenta solo al cobrar).
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, avisos, esAdmin } from '../api.js'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { dmy, nombreArchivo, nombreCliente, pdfCotizacion, telefonoWa, textoWhatsApp } from '../cotizacion-pdf.js'
import { fecha, hoy, nombrePresentacion, nombreProducto, q } from '../formato.js'

const route = useRoute()
const router = useRouter()
const filtro = reactive({ q: '', estado: '', page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const detalle = ref(null)
let pdf = null // se prepara al abrir el detalle: compartir en el celular necesita el archivo listo al tocar el botón

const vencida = (c) => c.estado === 'pendiente' && c.validaHasta < hoy()
const estado = (c) =>
  vencida(c)
    ? { texto: 'vencida', clase: 'badge-warning' }
    : { texto: c.estado, clase: { pendiente: 'badge-primary', convertida: 'badge-success', anulada: 'badge-danger' }[c.estado] }

async function cargar() {
  try {
    lista.value = await api('/cotizaciones', { query: { ...filtro, estado: filtro.estado || undefined, q: filtro.q || undefined } })
  } catch (e) {
    avisos.error(e)
  }
}

async function ver(id) {
  pdf = null
  try {
    detalle.value = await api(`/cotizaciones/${id}`)
    pdf = await pdfCotizacion(detalle.value)
  } catch (e) {
    avisos.error(e)
  }
}

function descargar() {
  pdf?.save(nombreArchivo(detalle.value))
}

/** Celular: comparte el PDF directo a WhatsApp. Computadora: descarga el PDF y abre WhatsApp con el mensaje. */
async function whatsapp() {
  const c = detalle.value
  const texto = textoWhatsApp(c)
  const archivo = pdf && new File([pdf.output('blob')], nombreArchivo(c), { type: 'application/pdf' })
  if (archivo && navigator.canShare?.({ files: [archivo] })) {
    try {
      return await navigator.share({ files: [archivo], text: texto })
    } catch (e) {
      if (e.name === 'AbortError') return
    }
  }
  descargar()
  window.open(`https://wa.me/${telefonoWa(c.telefono)}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener')
}

function convertir() {
  router.push({ path: '/venta', query: { cotizacion: detalle.value.id } })
}

async function anular() {
  if (!(await avisos.confirmar(`¿Anular la cotización #${detalle.value.id}?`))) return
  try {
    detalle.value = await api(`/cotizaciones/${detalle.value.id}/anular`, { method: 'PATCH' })
    cargar()
  } catch (e) {
    avisos.error(e)
  }
}

onMounted(() => {
  cargar()
  if (route.query.ver) ver(Number(route.query.ver))
})
</script>

<template>
  <div class="card">
    <div class="body">
      <form class="row g-2 align-items-center mb-3" @submit.prevent="(filtro.page = 1), cargar()">
        <div class="col-12 col-md-5">
          <div class="input-group">
            <input v-model.trim="filtro.q" class="form-control" placeholder="Cliente o número de cotización" />
            <div class="input-group-append"><button class="btn btn-outline-primary"><i class="zmdi zmdi-search" /></button></div>
          </div>
        </div>
        <div class="col-auto">
          <select v-model="filtro.estado" class="form-control" @change="(filtro.page = 1), cargar()">
            <option value="">Todas</option>
            <option value="pendiente">Pendientes</option>
            <option value="convertida">Convertidas en venta</option>
            <option value="anulada">Anuladas</option>
          </select>
        </div>
        <div class="col-auto ml-md-auto">
          <RouterLink to="/cotizacion" class="btn btn-primary"><i class="zmdi zmdi-plus mr-1" />Nueva cotización</RouterLink>
        </div>
      </form>

      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead>
            <tr><th>#</th><th>Fecha</th><th>Cliente</th><th v-if="esAdmin()">Vendedor</th><th>Válida hasta</th><th class="text-right">Total</th><th>Estado</th><th /></tr>
          </thead>
          <tbody>
            <tr v-for="c in lista.data" :key="c.id">
              <td>{{ c.id }}</td>
              <td>{{ fecha(c.fecha) }}</td>
              <td>{{ nombreCliente(c) }}</td>
              <td v-if="esAdmin()">{{ c.usuario.nombre }}</td>
              <td>{{ dmy(c.validaHasta) }}</td>
              <td class="text-right">{{ q(c.total) }}</td>
              <td><span class="badge" :class="estado(c).clase">{{ estado(c).texto }}</span></td>
              <td class="text-right"><button class="btn btn-sm btn-outline-primary" aria-label="Ver" @click="ver(c.id)"><i class="zmdi zmdi-eye" /></button></td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="8" class="text-center text-muted py-4">Sin cotizaciones</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <Modal v-if="detalle" :titulo="`Cotización #${detalle.id}`" tamano="modal-lg" @cerrar="detalle = null">
    <p class="mb-2">
      {{ fecha(detalle.fecha) }} · <b>{{ nombreCliente(detalle) }}</b>
      <span v-if="detalle.telefono"> · Tel. {{ detalle.telefono }}</span> · Atendió: {{ detalle.usuario.nombre }}
    </p>
    <p class="mb-3">
      Válida hasta <b>{{ dmy(detalle.validaHasta) }}</b>
      <span class="badge ml-1" :class="estado(detalle).clase">{{ estado(detalle).texto }}</span>
      <span v-if="detalle.ventaId" class="ml-1">· Venta #{{ detalle.ventaId }}</span>
    </p>
    <table v-tarjetas class="table">
      <thead><tr><th>Producto</th><th class="text-right">Cant.</th><th class="text-right">Precio</th><th class="text-right">Subtotal</th></tr></thead>
      <tbody>
        <tr v-for="d in detalle.detalles" :key="d.id">
          <td>{{ nombreProducto(d.producto) }} · {{ nombrePresentacion(d.presentacion) }}</td>
          <td class="text-right">{{ d.cantidad }}</td>
          <td class="text-right">{{ q(d.precioUnitario) }}</td>
          <td class="text-right">{{ q(d.subtotal) }}</td>
        </tr>
      </tbody>
      <tfoot><tr><th colspan="3" class="text-right">Total</th><th class="text-right">{{ q(detalle.total) }}</th></tr></tfoot>
    </table>
    <p v-if="detalle.observaciones" class="small text-muted mb-0">Observaciones: {{ detalle.observaciones }}</p>
    <template #pie>
      <button v-if="detalle.estado === 'pendiente'" class="btn btn-outline-danger mr-auto" @click="anular">Anular</button>
      <button class="btn btn-primary" @click="descargar"><i class="zmdi zmdi-download mr-1" />PDF</button>
      <button class="btn btn-success" @click="whatsapp"><i class="zmdi zmdi-whatsapp mr-1" />WhatsApp</button>
      <button v-if="detalle.estado === 'pendiente'" class="btn btn-warning" @click="convertir"><i class="zmdi zmdi-shopping-cart mr-1" />Convertir en venta</button>
    </template>
  </Modal>
</template>
