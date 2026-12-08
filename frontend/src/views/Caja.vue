<script setup>
// Caja del negocio (una sola gaveta): apertura con fondo inicial y cierre contando el efectivo.
// Cierre a ciegas: solo el administrador ve los totales, el esperado, la diferencia y el historial.
import { computed, onMounted, reactive, ref } from 'vue'
import { api, avisos, esAdmin } from '../api.js'
import Paginacion from '../components/Paginacion.vue'
import { centavos, deCentavos, fecha, q } from '../formato.js'

const actual = ref(undefined) // undefined = cargando; null = sin caja abierta
const fondo = ref('')
const contado = ref('')
const observaciones = ref('')
const filtro = reactive({ page: 1, limit: 15 })
const historial = ref({ data: [], total: 0 })
const enviando = ref(false)

const diferencia = computed(() => (contado.value === '' ? null : centavos(contado.value) - centavos(actual.value?.efectivoEsperado)))
const etiqueta = (d) => (d < 0 ? { texto: 'Faltante', clase: 'text-danger' } : d > 0 ? { texto: 'Sobrante', clase: 'text-warning' } : { texto: 'Cuadra', clase: 'text-success' })

async function cargar() {
  try {
    ;[actual.value, historial.value] = await Promise.all([api('/caja/actual'), esAdmin() ? api('/caja', { query: filtro }) : historial.value])
  } catch (e) {
    avisos.error(e)
  }
}

async function abrir() {
  enviando.value = true
  try {
    actual.value = await api('/caja/abrir', { method: 'POST', body: { fondoInicial: Number(fondo.value || 0) } })
    fondo.value = ''
    avisos.ok('Caja abierta')
    cargar()
  } catch (e) {
    avisos.error(e)
  } finally {
    enviando.value = false
  }
}

async function cerrar() {
  const d = diferencia.value
  const texto = `${esAdmin() ? `${etiqueta(d).texto}${d ? ` de ${q(deCentavos(Math.abs(d)))}` : ''}. ` : ''}Después de cerrar ya no se puede cambiar.`
  if (!(await avisos.confirmar(`¿Cerrar la caja con ${q(contado.value)} contados?`, texto))) return
  enviando.value = true
  try {
    const c = await api('/caja/cerrar', { method: 'POST', body: { efectivoContado: Number(contado.value), observaciones: observaciones.value || undefined } })
    contado.value = ''
    observaciones.value = ''
    if (!esAdmin()) {
      avisos.ok(`Caja #${c.id} cerrada con ${q(c.efectivoContado)} contados`)
      return cargar()
    }
    const dif = centavos(c.diferencia)
    avisos.fire({
      icon: dif === 0 ? 'success' : 'warning',
      title: `Caja #${c.id} cerrada`,
      html: `Esperado <b>${q(c.efectivoEsperado)}</b> · Contado <b>${q(c.efectivoContado)}</b><br>${etiqueta(dif).texto}${dif ? ` de <b>${q(deCentavos(Math.abs(dif)))}</b>` : ''}`,
    })
    cargar()
  } catch (e) {
    avisos.error(e)
  } finally {
    enviando.value = false
  }
}

onMounted(cargar)
</script>

<template>
  <div class="row g-3">
    <div class="col-12 col-lg-5">
      <div v-if="actual === null" class="card">
        <div class="body">
          <h5>Abrir caja</h5>
          <p class="small text-muted">Es la caja de todo el negocio: todos venden en ella. Cuente el efectivo con que empieza el día (el fondo para dar vuelto).</p>
          <form @submit.prevent="abrir">
            <label class="form-label" for="fondo">Fondo inicial</label>
            <div class="input-group input-group-lg mb-3">
              <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
              <input id="fondo" v-model="fondo" type="number" min="0" step="0.01" class="form-control" required />
            </div>
            <button class="btn btn-success btn-lg w-100" :disabled="enviando"><i class="zmdi zmdi-lock-open mr-2" />Abrir caja</button>
          </form>
        </div>
      </div>

      <div v-else-if="actual" class="card">
        <div class="body">
          <h5 class="mb-1">Caja #{{ actual.id }} <span class="badge badge-success">abierta</span></h5>
          <p class="small text-muted">Desde {{ fecha(actual.apertura) }} · la abrió {{ actual.usuario.nombre }}</p>
          <p v-if="!esAdmin()" class="small">Al final del día cuente el efectivo de la gaveta y escríbalo aquí. El administrador revisa el cuadre.</p>
          <table v-if="esAdmin()" class="table table-sm mb-3">
            <tbody>
              <tr><td>Fondo inicial</td><td class="text-right">{{ q(actual.fondoInicial) }}</td></tr>
              <tr><td>Ventas en efectivo ({{ actual.ventasContado }} de contado)</td><td class="text-right">{{ q(actual.ventasEfectivo) }}</td></tr>
              <tr><td>Abonos en efectivo</td><td class="text-right">{{ q(actual.abonosEfectivo) }}</td></tr>
              <tr v-if="Number(actual.devolucionesEfectivo)"><td>Devoluciones en efectivo</td><td class="text-right text-danger">− {{ q(actual.devolucionesEfectivo) }}</td></tr>
              <tr class="font-weight-bold fs-5"><td>Efectivo esperado</td><td class="text-right">{{ q(actual.efectivoEsperado) }}</td></tr>
              <tr class="text-muted"><td>Transferencias (ventas + abonos)</td><td class="text-right">{{ q(deCentavos(centavos(actual.ventasTransferencia) + centavos(actual.abonosTransferencia))) }}</td></tr>
              <tr class="text-muted"><td>Ventas al crédito ({{ actual.ventasCredito }})</td><td class="text-right">{{ q(actual.totalCredito) }}</td></tr>
            </tbody>
          </table>
          <template v-if="esAdmin() && actual.porVendedor?.length">
            <h6 class="mb-1">Por quien atendió</h6>
            <table class="table table-sm small mb-3">
              <thead><tr><th>Atendió</th><th class="text-right">Ventas</th><th class="text-right">Efectivo</th><th class="text-right">Transf.</th><th class="text-right">Crédito</th></tr></thead>
              <tbody>
                <tr v-for="p in actual.porVendedor" :key="p.nombre">
                  <td>{{ p.nombre }}</td><td class="text-right">{{ p.ventas }}</td><td class="text-right">{{ q(p.efectivo) }}</td>
                  <td class="text-right">{{ q(p.transferencia) }}</td><td class="text-right">{{ q(p.credito) }}</td>
                </tr>
              </tbody>
            </table>
          </template>
          <form @submit.prevent="cerrar">
            <label class="form-label" for="contado">Efectivo contado</label>
            <div class="input-group input-group-lg mb-2">
              <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
              <input id="contado" v-model="contado" type="number" min="0" step="0.01" class="form-control" required />
            </div>
            <div v-if="esAdmin() && diferencia !== null" class="fs-5 mb-2" :class="etiqueta(diferencia).clase">
              {{ etiqueta(diferencia).texto }}<b v-if="diferencia"> {{ q(deCentavos(Math.abs(diferencia))) }}</b>
            </div>
            <label class="form-label" for="obs-cierre">Observaciones</label>
            <input id="obs-cierre" v-model.trim="observaciones" class="form-control mb-3" maxlength="255" />
            <button class="btn btn-danger btn-lg w-100" :disabled="enviando || contado === ''"><i class="zmdi zmdi-lock mr-2" />Cerrar caja</button>
          </form>
        </div>
      </div>
    </div>

    <div v-if="esAdmin()" class="col-12 col-lg-7">
      <div class="card">
        <div class="body">
          <h5>Cierres de caja</h5>
          <div class="table-responsive">
            <table v-tarjetas class="table c_table theme-color align-middle">
              <thead>
                <tr><th>#</th><th>Abrió / cerró</th><th>Apertura / cierre</th><th class="text-right">Esperado</th><th class="text-right">Contado</th><th class="text-right">Diferencia</th></tr>
              </thead>
              <tbody>
                <tr v-for="c in historial.data" :key="c.id">
                  <td>{{ c.id }}</td>
                  <td>{{ c.usuario.nombre }}<br /><span class="text-muted">{{ c.cerradaPor?.nombre ?? '' }}</span></td>
                  <td class="small">{{ fecha(c.apertura) }}<br />{{ c.cierre ? fecha(c.cierre) : 'abierta' }}</td>
                  <td class="text-right">{{ c.efectivoEsperado == null ? '—' : q(c.efectivoEsperado) }}</td>
                  <td class="text-right">{{ c.efectivoContado == null ? '—' : q(c.efectivoContado) }}</td>
                  <td class="text-right">
                    <template v-if="c.diferencia != null">
                      <b :class="etiqueta(centavos(c.diferencia)).clase">{{ q(c.diferencia) }}</b>
                      <small class="d-block text-muted">{{ etiqueta(centavos(c.diferencia)).texto }}</small>
                    </template>
                    <span v-else-if="c.estado === 'abierta'" class="badge badge-success">abierta</span>
                    <span v-else>—</span>
                    <small v-if="c.observaciones" class="d-block text-muted">{{ c.observaciones }}</small>
                  </td>
                </tr>
                <tr v-if="!historial.data.length"><td colspan="6" class="text-center text-muted py-4">Sin cajas</td></tr>
              </tbody>
            </table>
          </div>
          <Paginacion :total="historial.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
        </div>
      </div>
    </div>
  </div>
</template>
