<script setup>
// Devoluciones de clientes sobre una venta. Buen estado: regresa al inventario. Dañado: no regresa (pérdida).
// Venta al crédito: primero se rebaja el saldo; lo demás se reembolsa desde la caja de quien registra.
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api, avisos, uuid } from '../api.js'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { centavos, deCentavos, fecha, nombrePresentacion, nombreProducto, q } from '../formato.js'

const route = useRoute()
const filtro = reactive({ page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const numero = ref('')
const nueva = ref(null)
const guardando = ref(false)

async function cargar() {
  try {
    lista.value = await api('/devoluciones', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}

async function buscarVenta(id = numero.value) {
  if (!id) return
  try {
    const v = await api(`/devoluciones/venta/${id}`)
    if (v.estado !== 'activa') return avisos.error(`La venta #${id} está anulada`)
    nueva.value = {
      clave: uuid(),
      venta: v,
      metodoReembolso: 'efectivo',
      observaciones: '',
      lineas: v.detalles.map((d) => ({ d, cantidad: 0, buenEstado: true })),
    }
  } catch (e) {
    avisos.error(e)
  }
}

const total = computed(() => nueva.value?.lineas.reduce((a, l) => a + centavos(l.d.precioUnitario) * (l.cantidad || 0), 0) ?? 0)
const aSaldo = computed(() => (nueva.value?.venta.tipoPago === 'credito' ? Math.min(total.value, centavos(nueva.value.venta.saldo)) : 0))
const reembolso = computed(() => total.value - aSaldo.value)

async function guardar() {
  const n = nueva.value
  const detalles = n.lineas.filter((l) => l.cantidad > 0).map((l) => ({ detalleVentaId: l.d.id, cantidad: l.cantidad, buenEstado: l.buenEstado }))
  if (!detalles.length) return avisos.error('Escriba cuánto devuelve')
  if (n.lineas.some((l) => l.cantidad > l.d.puedeDevolver)) return avisos.error('Hay cantidades mayores a lo que se puede devolver')
  guardando.value = true
  try {
    const r = await api('/devoluciones', {
      method: 'POST',
      body: { clave: n.clave, ventaId: n.venta.id, metodoReembolso: n.metodoReembolso, observaciones: n.observaciones || undefined, detalles },
    })
    nueva.value = null
    numero.value = ''
    avisos.fire({
      icon: 'success',
      title: `Devolución #${r.id} registrada`,
      html:
        (Number(r.aSaldo) ? `Se rebajó <b>${q(r.aSaldo)}</b> del saldo<br>` : '') +
        (Number(r.reembolso) ? `Entregue al cliente <b class="fs-3">${q(r.reembolso)}</b> (${r.metodoReembolso})` : ''),
    })
    cargar()
  } catch (e) {
    avisos.error(e)
  } finally {
    guardando.value = false
  }
}

onMounted(() => {
  cargar()
  if (route.query.venta) buscarVenta(Number(route.query.venta))
})
</script>

<template>
  <div class="card">
    <div class="body">
      <form class="row g-2 align-items-center mb-3" @submit.prevent="buscarVenta()">
        <div class="col-12 col-md-5">
          <div class="input-group">
            <input v-model.number="numero" type="number" min="1" class="form-control" placeholder="No. de venta (está en el comprobante)" aria-label="Número de venta" />
            <div class="input-group-append"><button class="btn btn-primary"><i class="zmdi zmdi-undo mr-1" />Nueva devolución</button></div>
          </div>
        </div>
      </form>
      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead><tr><th>#</th><th>Fecha</th><th>Venta</th><th>Productos</th><th>Registró</th><th class="text-right">Total</th><th class="text-right">Reembolso</th></tr></thead>
          <tbody>
            <tr v-for="d in lista.data" :key="d.id">
              <td>{{ d.id }}</td>
              <td>{{ fecha(d.fecha) }}</td>
              <td>#{{ d.ventaId }}<small class="d-block text-muted">{{ d.venta.cliente?.nombre ?? 'Consumidor final' }}</small></td>
              <td class="small">
                <div v-for="x in d.detalles" :key="x.id">
                  {{ x.cantidad }} {{ nombrePresentacion(x.presentacion) }} · {{ nombreProducto(x.producto) }}
                  <span v-if="!x.buenEstado" class="badge badge-danger">dañado</span>
                </div>
              </td>
              <td>{{ d.usuario.nombre }}</td>
              <td class="text-right">{{ q(d.total) }}<small v-if="Number(d.aSaldo)" class="d-block text-muted">{{ q(d.aSaldo) }} al saldo</small></td>
              <td class="text-right">{{ Number(d.reembolso) ? `${q(d.reembolso)} (${d.metodoReembolso})` : '—' }}</td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="7" class="text-center text-muted py-4">Sin devoluciones</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <Modal v-if="nueva" :titulo="`Devolución de la venta #${nueva.venta.id}`" tamano="modal-lg" @cerrar="nueva = null">
    <p class="small">
      {{ fecha(nueva.venta.fecha) }} · {{ nueva.venta.cliente?.nombre ?? 'Consumidor final' }} · Vendió {{ nueva.venta.usuario.nombre }}
      <span v-if="nueva.venta.tipoPago === 'credito'"> · Al crédito, saldo {{ q(nueva.venta.saldo) }}</span>
    </p>
    <form id="form-devolucion" @submit.prevent="guardar">
      <table v-tarjetas class="table align-middle">
        <thead><tr><th>Producto</th><th class="text-right">Vendido</th><th style="width: 110px">Devuelve</th><th>Estado</th><th class="text-right">Valor</th></tr></thead>
        <tbody>
          <tr v-for="l in nueva.lineas" :key="l.d.id">
            <td>{{ nombreProducto(l.d.producto) }} · {{ nombrePresentacion(l.d.presentacion) }}<small class="d-block text-muted">@ {{ q(l.d.precioUnitario) }}</small></td>
            <td class="text-right">{{ l.d.cantidad }}<small v-if="l.d.devuelto" class="d-block text-muted">ya devolvió {{ l.d.devuelto }}</small></td>
            <td><input v-model.number="l.cantidad" type="number" min="0" :max="l.d.puedeDevolver" class="form-control" :disabled="!l.d.puedeDevolver" :aria-label="`Devuelve de ${l.d.producto.nombre}`" /></td>
            <td>
              <select v-model="l.buenEstado" class="form-control form-control-sm" :aria-label="`Estado de ${l.d.producto.nombre}`">
                <option :value="true">Buen estado (regresa)</option>
                <option :value="false">Dañado (no regresa)</option>
              </select>
            </td>
            <td class="text-right">{{ q(deCentavos(centavos(l.d.precioUnitario) * (l.cantidad || 0))) }}</td>
          </tr>
        </tbody>
      </table>
      <div class="text-right mb-3">
        <div>Total devuelto <b>{{ q(deCentavos(total)) }}</b></div>
        <div v-if="aSaldo" class="text-muted">Se rebaja del saldo {{ q(deCentavos(aSaldo)) }}</div>
        <div class="fs-5">Reembolso al cliente <b>{{ q(deCentavos(reembolso)) }}</b></div>
      </div>
      <div v-if="reembolso > 0" class="btn-group w-100 mb-3" role="group" aria-label="Cómo se reembolsa">
        <button type="button" class="btn" :class="nueva.metodoReembolso === 'efectivo' ? 'btn-primary' : 'btn-outline-primary'" @click="nueva.metodoReembolso = 'efectivo'">Efectivo (sale de su caja)</button>
        <button type="button" class="btn" :class="nueva.metodoReembolso === 'transferencia' ? 'btn-primary' : 'btn-outline-primary'" @click="nueva.metodoReembolso = 'transferencia'">Transferencia</button>
      </div>
      <label class="form-label" for="obs-dev">Motivo / observaciones</label>
      <input id="obs-dev" v-model.trim="nueva.observaciones" class="form-control" maxlength="255" />
    </form>
    <template #pie>
      <button class="btn btn-danger" @click="nueva = null">Cancelar</button>
      <button class="btn btn-success" form="form-devolucion" :disabled="guardando || !total">Registrar devolución</button>
    </template>
  </Modal>
</template>
