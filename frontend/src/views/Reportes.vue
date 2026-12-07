<script setup>
// Reportes del administrador: ventas del período, productos más vendidos, ganancia bruta (por producto y por tipo
// de precio) y lo descartado por daño o vencimiento al costo de compra. Todo neto de devoluciones.
import { computed, onMounted, reactive, ref } from 'vue'
import { api, avisos } from '../api.js'
import { dmy, hoy, q } from '../formato.js'

const filtro = reactive({ desde: hoy(), hasta: hoy() })
const r = ref(null)
const imprimir = () => window.print()

function periodo(tipo) {
  const d = new Date(`${hoy()}T12:00:00`)
  const iso = (x) => x.toISOString().slice(0, 10)
  if (tipo === 'semana') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // desde el lunes
  if (tipo === 'mes') d.setDate(1)
  filtro.desde = iso(d)
  filtro.hasta = hoy()
  cargar()
}

async function cargar() {
  try {
    r.value = await api('/reportes', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}

const margen = (x) => (Number(x.total) > 0 ? `${((Number(x.ganancia) / Number(x.total)) * 100).toFixed(1)}%` : '—')
const maxDia = computed(() => Math.max(1, ...(r.value?.porDia.map((d) => Number(d.total)) ?? [])))
const ventasNetas = computed(() => r.value && r.value.resumen.vendido)
const totalDescartes = computed(() => r.value?.descartes.reduce((a, d) => a + Number(d.valor), 0) ?? 0)
const TIPO = { unidad: 'Unidad / público', menudeo: 'Menudeo', mayoreo: 'Mayoreo' }
const MOTIVO = { vencido: 'Vencido', danado: 'Dañado' }
const miles = (n) => Number(n).toLocaleString('es-GT')

onMounted(cargar)
</script>

<template>
  <div class="card no-print">
    <div class="body">
      <form class="row g-2 align-items-end" @submit.prevent="cargar">
        <div class="col-auto">
          <div class="btn-group" role="group" aria-label="Período">
            <button type="button" class="btn btn-outline-primary" @click="periodo('hoy')">Hoy</button>
            <button type="button" class="btn btn-outline-primary" @click="periodo('semana')">Esta semana</button>
            <button type="button" class="btn btn-outline-primary" @click="periodo('mes')">Este mes</button>
          </div>
        </div>
        <div class="col-6 col-md-2"><label class="form-label small mb-1" for="desde">Desde</label><input id="desde" v-model="filtro.desde" type="date" class="form-control" required /></div>
        <div class="col-6 col-md-2"><label class="form-label small mb-1" for="hasta">Hasta</label><input id="hasta" v-model="filtro.hasta" type="date" class="form-control" required /></div>
        <div class="col-auto"><button class="btn btn-primary"><i class="zmdi zmdi-search mr-1" />Ver</button></div>
        <div class="col-auto ml-md-auto"><button type="button" class="btn btn-outline-secondary" @click="imprimir"><i class="zmdi zmdi-print mr-1" />Imprimir</button></div>
      </form>
    </div>
  </div>

  <template v-if="r">
    <h5 class="mb-3">Del {{ dmy(filtro.desde) }} al {{ dmy(filtro.hasta) }}</h5>
    <div class="row g-3 mb-3">
      <div class="col-6 col-lg-3"><div class="card mb-0"><div class="body"><div class="small text-muted">Ventas netas</div><div class="fs-4 font-weight-bold">{{ q(ventasNetas) }}</div><div class="small text-muted">Devoluciones {{ q(r.resumen.devoluciones) }}</div></div></div></div>
      <div class="col-6 col-lg-3"><div class="card mb-0"><div class="body"><div class="small text-muted">Costo de lo vendido</div><div class="fs-4 font-weight-bold">{{ q(r.resumen.costo) }}</div></div></div></div>
      <div class="col-6 col-lg-3"><div class="card mb-0"><div class="body"><div class="small text-muted">Ganancia bruta</div><div class="fs-4 font-weight-bold text-success">{{ q(r.resumen.ganancia) }}</div><div class="small text-muted">Margen {{ margen({ total: r.resumen.vendido, ganancia: r.resumen.ganancia }) }}</div></div></div></div>
      <div class="col-6 col-lg-3"><div class="card mb-0"><div class="body"><div class="small text-muted">Descartado (al costo)</div><div class="fs-4 font-weight-bold text-danger">{{ q(totalDescartes) }}</div></div></div></div>
    </div>

    <div class="row g-3">
      <div class="col-12 col-lg-5">
        <div class="card">
          <div class="body">
            <h6>Cómo se cobró</h6>
            <table class="table table-sm mb-0">
              <tbody>
                <tr><td>Contado en efectivo</td><td class="text-right">{{ q(r.resumen.efectivo) }}</td></tr>
                <tr><td>Contado por transferencia</td><td class="text-right">{{ q(r.resumen.transferencia) }}</td></tr>
                <tr><td>Al crédito</td><td class="text-right">{{ q(r.resumen.credito) }}</td></tr>
                <tr><td>Abonos cobrados</td><td class="text-right">{{ q(r.resumen.abonos) }}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="body">
            <h6>Ganancia por tipo de precio</h6>
            <table class="table table-sm mb-0">
              <thead><tr><th>Precio</th><th class="text-right">Vendido</th><th class="text-right">Ganancia</th><th class="text-right">Margen</th></tr></thead>
              <tbody>
                <tr v-for="t in r.porTipoPrecio" :key="t.tipoPrecio">
                  <td>{{ TIPO[t.tipoPrecio] }}</td><td class="text-right">{{ q(t.total) }}</td><td class="text-right">{{ q(t.ganancia) }}</td><td class="text-right">{{ margen(t) }}</td>
                </tr>
                <tr v-if="!r.porTipoPrecio.length"><td colspan="4" class="text-muted text-center">Sin ventas</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="body">
            <h6>Ventas por día</h6>
            <table class="table table-sm mb-0">
              <tbody>
                <tr v-for="d in r.porDia" :key="d.dia">
                  <td style="width: 95px">{{ dmy(d.dia) }}</td>
                  <td><div class="barra" :style="{ width: `${(Number(d.total) / maxDia) * 100}%` }" /></td>
                  <td class="text-right text-nowrap">{{ q(d.total) }}<small class="d-block text-muted">{{ d.ventas }} ventas</small></td>
                </tr>
                <tr v-if="!r.porDia.length"><td class="text-muted text-center">Sin ventas</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="col-12 col-lg-7">
        <div class="card">
          <div class="body">
            <h6>Productos más vendidos y su ganancia</h6>
            <div class="table-responsive">
              <table v-tarjetas class="table table-sm align-middle mb-0">
                <thead><tr><th>Producto</th><th class="text-right">Cantidad</th><th class="text-right">Vendido</th><th class="text-right">Costo</th><th class="text-right">Ganancia</th><th class="text-right">Margen</th></tr></thead>
                <tbody>
                  <tr v-for="p in r.productos" :key="p.id">
                    <td>{{ [p.nombre, p.marca, p.tamano].filter(Boolean).join(' · ') }}</td>
                    <td class="text-right text-nowrap">{{ miles(p.unidades) }} {{ p.unidadBase }}</td>
                    <td class="text-right">{{ q(p.total) }}</td>
                    <td class="text-right">{{ q(p.costo) }}</td>
                    <td class="text-right font-weight-bold">{{ q(p.ganancia) }}</td>
                    <td class="text-right">{{ margen(p) }}</td>
                  </tr>
                  <tr v-if="!r.productos.length"><td colspan="6" class="text-muted text-center">Sin ventas</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="body">
            <h6>Descartado por daño o vencimiento</h6>
            <table v-tarjetas class="table table-sm mb-0">
              <thead><tr><th>Producto</th><th>Motivo</th><th class="text-right">Unidades</th><th class="text-right">Valor al costo</th></tr></thead>
              <tbody>
                <tr v-for="d in r.descartes" :key="`${d.id}-${d.motivo}`">
                  <td>{{ d.nombre }}</td><td>{{ MOTIVO[d.motivo] }}</td><td class="text-right">{{ miles(d.unidades) }} {{ d.unidadBase }}</td><td class="text-right">{{ q(d.valor) }}</td>
                </tr>
                <tr v-if="!r.descartes.length"><td colspan="4" class="text-muted text-center">Nada descartado</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </template>
</template>

<style scoped>
.barra {
  height: 14px;
  min-width: 2px;
  border-radius: 3px;
  background: var(--pf-azul);
}
</style>
