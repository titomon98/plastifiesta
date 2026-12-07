<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api.js'
import logo from '../assets/logo.png'
import { dmy, fecha, nombreProducto, q } from '../formato.js'

const v = ref(null)
const error = ref('')
const imprimir = () => window.print()
const id = useRoute().params.id
onMounted(async () => {
  try {
    v.value = await api(`/ventas/${id}`)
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
    <template v-if="v">
      <div class="text-center">
        <img :src="logo" alt="Plastifiesta" width="110" height="110" />
        <div class="font-weight-bold">PLASTIFIESTA</div>
        <div class="small">Distribuidora</div>
      </div>
      <hr />
      <div class="small">
        <div>Comprobante de venta <b>#{{ v.id }}</b> <span v-if="v.estado === 'anulada'" class="text-danger font-weight-bold">ANULADA</span></div>
        <div>Fecha: {{ fecha(v.fecha) }}</div>
        <div>Cliente: {{ v.cliente?.nombre ?? 'Consumidor final' }} · NIT: {{ v.nit }}</div>
        <div>Atendió: {{ v.usuario.nombre }}</div>
      </div>
      <hr />
      <table class="w-100 small">
        <tr v-for="d in v.detalles" :key="d.id">
          <td>{{ d.cantidad }} {{ d.presentacion.nombre }} · {{ nombreProducto(d.producto) }}<br /><span class="text-muted">@ {{ q(d.precioUnitario) }}</span></td>
          <td class="text-right align-top">{{ q(d.subtotal) }}</td>
        </tr>
      </table>
      <hr />
      <div class="d-flex justify-content-between font-weight-bold fs-5"><span>TOTAL</span><span>{{ q(v.total) }}</span></div>
      <div v-if="v.metodoPago" class="small">Pago en {{ v.metodoPago }}<span v-if="v.referenciaPago"> · Ref. {{ v.referenciaPago }}</span></div>
      <div v-if="v.tipoPago === 'credito'" class="small mt-2">
        <div class="font-weight-bold">VENTA AL CRÉDITO</div>
        <div>Fecha acordada de pago: {{ dmy(v.fechaPago) }}</div>
        <div class="d-flex justify-content-between"><span>Saldo pendiente</span><b>{{ q(v.saldo) }}</b></div>
        <div class="mt-4 pt-1 border-top border-dark text-center">Firma del cliente</div>
      </div>
      <p class="text-center small mt-3 mb-0">Este comprobante no es factura.<br />¡Gracias por su compra!</p>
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
