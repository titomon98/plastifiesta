<script setup>
// Cuentas por cobrar: quién debe, qué está vencido, estado de cuenta por cliente, abonos con recibo imprimible.
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api, avisos, esAdmin, uuid } from '../api.js'
import Modal from '../components/Modal.vue'
import { centavos, dmy, fecha, hoy, q } from '../formato.js'

const route = useRoute()
const filtro = reactive({ q: '', vencidos: false })
const resumen = ref({ data: [], debe: '0', vencido: '0' })
const cuenta = ref(null) // estado de cuenta del cliente abierto
const abono = ref(null) // formulario de abono a una venta
const guardando = ref(false)

const vencida = (v) => v.estado === 'activa' && Number(v.saldo) > 0 && v.fechaPago < hoy()
const estadoVenta = (v) =>
  v.estado === 'anulada'
    ? { texto: 'anulada', clase: 'badge-danger' }
    : Number(v.saldo) <= 0
      ? { texto: 'pagada', clase: 'badge-success' }
      : vencida(v)
        ? { texto: 'vencida', clase: 'badge-danger' }
        : { texto: 'pendiente', clase: 'badge-warning' }

async function cargar() {
  try {
    resumen.value = await api('/creditos', { query: { q: filtro.q || undefined, vencidos: filtro.vencidos || undefined } })
  } catch (e) {
    avisos.error(e)
  }
}

async function ver(id) {
  try {
    cuenta.value = await api(`/creditos/clientes/${id}`)
  } catch (e) {
    avisos.error(e)
  }
}

function abrirAbono(v) {
  abono.value = { venta: v, clave: uuid(), monto: Number(v.saldo).toFixed(2), metodo: 'efectivo', referencia: '' }
}

async function abonar() {
  const a = abono.value
  if (!(centavos(a.monto) > 0) || centavos(a.monto) > centavos(a.venta.saldo)) return avisos.error(`El abono debe ser entre Q 0.01 y ${q(a.venta.saldo)}`)
  guardando.value = true
  try {
    const r = await api('/creditos/abonos', {
      method: 'POST',
      body: { clave: a.clave, ventaId: a.venta.id, monto: Number(a.monto), metodo: a.metodo, referencia: a.referencia || undefined },
    })
    abono.value = null
    const ok = await avisos.fire({
      icon: 'success',
      title: `Abono #${r.id} registrado`,
      html: `Abonó <b>${q(r.monto)}</b><br>Saldo de la venta: <b>${q(r.saldoNuevo)}</b>`,
      showCancelButton: true,
      confirmButtonText: '<i class="zmdi zmdi-print"></i> Imprimir recibo',
      cancelButtonText: 'Cerrar',
    })
    if (ok.isConfirmed) window.open(`/recibo/${r.id}`, '_blank')
    await Promise.all([ver(cuenta.value.cliente.id), cargar()])
  } catch (e) {
    avisos.error(e)
  } finally {
    guardando.value = false
  }
}

async function anularAbono(a) {
  if (!(await avisos.confirmar(`¿Anular el abono #${a.id} de ${q(a.monto)}?`, 'El monto regresa al saldo de la venta.'))) return
  try {
    await api(`/creditos/abonos/${a.id}/anular`, { method: 'PATCH' })
    await Promise.all([ver(cuenta.value.cliente.id), cargar()])
  } catch (e) {
    avisos.error(e)
  }
}

const recibo = (id) => window.open(`/recibo/${id}`, '_blank')
const comprobante = (id) => window.open(`/comprobante/${id}`, '_blank')

onMounted(() => {
  cargar()
  if (route.query.cliente) ver(Number(route.query.cliente))
})
</script>

<template>
  <div class="row g-3 mb-3">
    <div class="col-6 col-md-3">
      <div class="card mb-0"><div class="body"><div class="text-muted small">Total por cobrar</div><div class="fs-4 font-weight-bold">{{ q(resumen.debe) }}</div></div></div>
    </div>
    <div class="col-6 col-md-3">
      <div class="card mb-0"><div class="body"><div class="text-muted small">Vencido</div><div class="fs-4 font-weight-bold text-danger">{{ q(resumen.vencido) }}</div></div></div>
    </div>
  </div>

  <div class="card">
    <div class="body">
      <form class="row g-2 align-items-center mb-3" @submit.prevent="cargar">
        <div class="col-12 col-md-5">
          <div class="input-group">
            <input v-model.trim="filtro.q" class="form-control" placeholder="Cliente, NIT o fiador" />
            <div class="input-group-append"><button class="btn btn-outline-primary" aria-label="Buscar"><i class="zmdi zmdi-search" /></button></div>
          </div>
        </div>
        <div class="col-auto">
          <div class="form-check">
            <input id="solo-vencidos" v-model="filtro.vencidos" type="checkbox" class="form-check-input" @change="cargar" />
            <label for="solo-vencidos" class="form-check-label">Solo con pagos vencidos</label>
          </div>
        </div>
      </form>

      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead>
            <tr><th>Cliente</th><th>Teléfono</th><th>Fiador</th><th class="text-right">Ventas</th><th>Próximo pago</th><th class="text-right">Vencido</th><th class="text-right">Debe</th><th /></tr>
          </thead>
          <tbody>
            <tr v-for="c in resumen.data" :key="c.id">
              <td>{{ c.nombre }}</td>
              <td>{{ c.telefono }}</td>
              <td>{{ c.fiadorNombre }}</td>
              <td class="text-right">{{ c.ventas }}</td>
              <td :class="{ 'text-danger font-weight-bold': c.proximoPago < hoy() }">{{ dmy(c.proximoPago) }}</td>
              <td class="text-right" :class="{ 'text-danger font-weight-bold': Number(c.vencido) > 0 }">{{ q(c.vencido) }}</td>
              <td class="text-right font-weight-bold">{{ q(c.debe) }}</td>
              <td class="text-right"><button class="btn btn-sm btn-outline-primary" aria-label="Estado de cuenta" @click="ver(c.id)"><i class="zmdi zmdi-eye" /></button></td>
            </tr>
            <tr v-if="!resumen.data.length"><td colspan="8" class="text-center text-muted py-4">Nadie debe por ahora</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <Modal v-if="cuenta" :titulo="`Estado de cuenta · ${cuenta.cliente.nombre}`" tamano="modal-xl" @cerrar="cuenta = null">
    <div class="row mb-2 small">
      <div class="col-md-4">
        <div>NIT {{ cuenta.cliente.nit }}<span v-if="cuenta.cliente.telefono"> · Tel. {{ cuenta.cliente.telefono }}</span></div>
        <div>Límite: {{ cuenta.cliente.limiteCredito == null ? 'sin límite' : q(cuenta.cliente.limiteCredito) }}</div>
      </div>
      <div class="col-md-5">
        <template v-if="cuenta.cliente.fiadorNombre">
          Fiador: <b>{{ cuenta.cliente.fiadorNombre }}</b>
          <span v-if="cuenta.cliente.fiadorTelefono"> · Tel. {{ cuenta.cliente.fiadorTelefono }}</span>
          <span v-if="cuenta.cliente.fiadorDpi"> · DPI {{ cuenta.cliente.fiadorDpi }}</span>
        </template>
        <span v-else class="text-muted">Sin fiador registrado</span>
      </div>
      <div class="col-md-3 text-md-right fs-5">Debe <b>{{ q(cuenta.debe) }}</b></div>
    </div>

    <h6 class="mt-3">Ventas al crédito</h6>
    <div class="table-responsive">
      <table v-tarjetas class="table align-middle">
        <thead><tr><th>Venta</th><th>Fecha</th><th>Vendedor</th><th>Paga el</th><th class="text-right">Total</th><th class="text-right">Saldo</th><th>Estado</th><th /></tr></thead>
        <tbody>
          <tr v-for="v in cuenta.ventas" :key="v.id">
            <td>#{{ v.id }}</td>
            <td>{{ fecha(v.fecha) }}</td>
            <td>{{ v.usuario.nombre }}</td>
            <td :class="{ 'text-danger font-weight-bold': vencida(v) }">{{ dmy(v.fechaPago) }}</td>
            <td class="text-right">{{ q(v.total) }}</td>
            <td class="text-right font-weight-bold">{{ q(v.saldo) }}</td>
            <td><span class="badge" :class="estadoVenta(v).clase">{{ estadoVenta(v).texto }}</span></td>
            <td class="text-right text-nowrap">
              <button class="btn btn-sm btn-outline-primary" title="Comprobante" aria-label="Comprobante" @click="comprobante(v.id)"><i class="zmdi zmdi-print" /></button>
              <button v-if="v.estado === 'activa' && Number(v.saldo) > 0" class="btn btn-sm btn-success ml-1" @click="abrirAbono(v)"><i class="zmdi zmdi-money mr-1" />Abonar</button>
            </td>
          </tr>
          <tr v-if="!cuenta.ventas.length"><td colspan="8" class="text-center text-muted py-3">Sin ventas al crédito</td></tr>
        </tbody>
      </table>
    </div>

    <h6 class="mt-3">Abonos</h6>
    <div class="table-responsive">
      <table v-tarjetas class="table align-middle mb-0">
        <thead><tr><th>Recibo</th><th>Fecha</th><th>Venta</th><th>Pago</th><th>Recibió</th><th class="text-right">Abono</th><th class="text-right">Saldo nuevo</th><th /></tr></thead>
        <tbody>
          <tr v-for="a in cuenta.abonos" :key="a.id" :class="{ 'text-muted': a.estado === 'anulado' }">
            <td>#{{ a.id }} <span v-if="a.estado === 'anulado'" class="badge badge-danger">anulado</span></td>
            <td>{{ fecha(a.fecha) }}</td>
            <td>#{{ a.ventaId }}</td>
            <td>{{ a.metodo }}<span v-if="a.referencia" class="small"> · {{ a.referencia }}</span></td>
            <td>{{ a.usuario.nombre }}</td>
            <td class="text-right font-weight-bold">{{ q(a.monto) }}</td>
            <td class="text-right">{{ q(a.saldoNuevo) }}</td>
            <td class="text-right text-nowrap">
              <button class="btn btn-sm btn-outline-primary" title="Recibo" aria-label="Recibo" @click="recibo(a.id)"><i class="zmdi zmdi-print" /></button>
              <button v-if="esAdmin() && a.estado === 'activo'" class="btn btn-sm btn-outline-danger ml-1" @click="anularAbono(a)">Anular</button>
            </td>
          </tr>
          <tr v-if="!cuenta.abonos.length"><td colspan="8" class="text-center text-muted py-3">Sin abonos</td></tr>
        </tbody>
      </table>
    </div>
  </Modal>

  <Modal v-if="abono" :titulo="`Abono a la venta #${abono.venta.id}`" @cerrar="abono = null">
    <form id="form-abono" @submit.prevent="abonar">
      <p class="mb-3">Saldo pendiente: <b>{{ q(abono.venta.saldo) }}</b> · Paga el {{ dmy(abono.venta.fechaPago) }}</p>
      <label class="form-label" for="monto">Monto del abono</label>
      <div class="input-group input-group-lg mb-3">
        <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
        <input id="monto" v-model="abono.monto" type="number" min="0.01" :max="abono.venta.saldo" step="0.01" class="form-control" required />
      </div>
      <div class="btn-group w-100 mb-3" role="group" aria-label="Forma de pago">
        <button type="button" class="btn" :class="abono.metodo === 'efectivo' ? 'btn-primary' : 'btn-outline-primary'" @click="abono.metodo = 'efectivo'">Efectivo</button>
        <button type="button" class="btn" :class="abono.metodo === 'transferencia' ? 'btn-primary' : 'btn-outline-primary'" @click="abono.metodo = 'transferencia'">Transferencia</button>
      </div>
      <template v-if="abono.metodo === 'transferencia'">
        <label class="form-label" for="referencia">No. de transferencia o boleta</label>
        <input id="referencia" v-model.trim="abono.referencia" class="form-control" maxlength="60" />
      </template>
    </form>
    <template #pie>
      <button class="btn btn-danger" @click="abono = null">Cancelar</button>
      <button class="btn btn-success" form="form-abono" :disabled="guardando">Registrar abono</button>
    </template>
  </Modal>
</template>
