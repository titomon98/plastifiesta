<script setup>
// Recibo de abono a una venta al crédito (mismo formato de ticket que el comprobante de venta).
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api.js'
import logo from '../assets/logo.png'
import { dmy, fecha, q } from '../formato.js'

const a = ref(null)
const error = ref('')
const imprimir = () => window.print()
const id = useRoute().params.id
onMounted(async () => {
  try {
    a.value = await api(`/creditos/abonos/${id}`)
    await nextTick()
    imprimir()
  } catch (e) {
    error.value = e.message
  }
})
</script>

<template>
  <div class="ticket mx-auto p-3 bg-white">
    <div v-if="error" class="alert alert-danger">{{ error }}</div>
    <template v-if="a">
      <div class="text-center">
        <img :src="logo" alt="Plastifiesta" width="110" height="110" />
        <div class="font-weight-bold">PLASTIFIESTA</div>
        <div class="small">Distribuidora</div>
      </div>
      <hr />
      <div class="small">
        <div>Recibo de abono <b>#{{ a.id }}</b> <span v-if="a.estado === 'anulado'" class="text-danger font-weight-bold">ANULADO</span></div>
        <div>Fecha: {{ fecha(a.fecha) }}</div>
        <div>Cliente: {{ a.cliente.nombre }}</div>
        <div>Venta #{{ a.venta.id }} del {{ fecha(a.venta.fecha).slice(0, 10) }} · Total {{ q(a.venta.total) }}</div>
        <div>Pago en {{ a.metodo }}<span v-if="a.referencia"> · Ref. {{ a.referencia }}</span></div>
        <div>Recibió: {{ a.usuario.nombre }}</div>
      </div>
      <hr />
      <table class="w-100 small">
        <tr><td>Saldo anterior</td><td class="text-right">{{ q(a.saldoAnterior) }}</td></tr>
        <tr class="font-weight-bold fs-5"><td>ABONO</td><td class="text-right">{{ q(a.monto) }}</td></tr>
        <tr><td>Saldo nuevo</td><td class="text-right font-weight-bold">{{ q(a.saldoNuevo) }}</td></tr>
      </table>
      <div v-if="Number(a.saldoNuevo) > 0" class="small mt-2">Fecha acordada de pago: {{ dmy(a.venta.fechaPago) }}</div>
      <div v-else class="small mt-2 font-weight-bold text-center">VENTA CANCELADA EN SU TOTALIDAD</div>
      <p class="text-center small mt-3 mb-0">Este recibo no es factura.<br />¡Gracias!</p>
      <button class="btn btn-primary w-100 mt-3 no-print" @click="imprimir">Imprimir</button>
    </template>
  </div>
</template>

<style scoped>
.ticket {
  max-width: 340px;
  font-family: ui-monospace, Menlo, monospace;
}
</style>
