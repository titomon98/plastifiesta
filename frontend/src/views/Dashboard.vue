<script setup>
import { computed, onMounted, ref } from 'vue'
import { api, avisos, esAdmin } from '../api.js'
import { q } from '../formato.js'

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const d = ref(null)

onMounted(async () => {
  try {
    d.value = await api('/dashboard')
  } catch (e) {
    avisos.error(e)
  }
})

// Ventas vs compras por mes del año, como barras simples (sin librería de gráficas).
const meses = computed(() => {
  if (!d.value?.ventasPorMes) return []
  const v = Object.fromEntries(d.value.ventasPorMes.map((x) => [x.mes, Number(x.total)]))
  const c = Object.fromEntries(d.value.comprasPorMes.map((x) => [x.mes, Number(x.total)]))
  const max = Math.max(1, ...Object.values(v), ...Object.values(c))
  return MESES.map((nombre, i) => ({ nombre, venta: v[i + 1] ?? 0, compra: c[i + 1] ?? 0, max }))
})
</script>

<template>
  <div v-if="d">
    <div class="row g-3 mb-3">
      <div class="col-6 col-lg-3">
        <div class="card kpi h-100"><div class="body">
          <div class="text-muted small">{{ esAdmin() ? 'Ventas de hoy' : 'Mis ventas de hoy' }}</div>
          <div class="valor">{{ d.hoy.ventas }}</div>
        </div></div>
      </div>
      <div v-if="esAdmin()" class="col-6 col-lg-3">
        <div class="card kpi h-100"><div class="body">
          <div class="text-muted small">Total vendido hoy</div>
          <div class="valor">{{ q(d.hoy.total) }}</div>
        </div></div>
      </div>
      <template v-if="esAdmin()">
        <div class="col-6 col-lg-3">
          <div class="card kpi h-100"><div class="body">
            <div class="text-muted small">Ganancia bruta del mes</div>
            <div class="valor">{{ q(d.gananciaMes) }}</div>
          </div></div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="card kpi h-100"><div class="body">
            <div class="text-muted small">Productos activos</div>
            <div class="valor">{{ d.productosActivos }}</div>
          </div></div>
        </div>
      </template>
      <div v-else class="col-12 col-lg-6">
        <RouterLink to="/venta" class="btn btn-warning btn-lg w-100 h-100 d-flex align-items-center justify-content-center fs-4">
          <i class="zmdi zmdi-scanner mr-2" />Nueva venta
        </RouterLink>
      </div>
    </div>

    <div v-if="esAdmin()" class="card">
      <div class="body">
        <div class="header p-0"><h2><strong>Ventas y compras</strong> del año</h2></div>
        <div class="grafica d-flex align-items-end gap-2 mt-3" style="height: 200px">
          <div v-for="m in meses" :key="m.nombre" class="flex-fill d-flex flex-column align-items-center h-100">
            <div class="d-flex align-items-end gap-1 flex-grow-1 w-100 justify-content-center">
              <div class="barra" :style="{ height: (m.venta / m.max) * 100 + '%', background: 'var(--pf-azul)' }" :title="`Ventas ${q(m.venta)}`" />
              <div class="barra" :style="{ height: (m.compra / m.max) * 100 + '%', background: 'var(--pf-amarillo)' }" :title="`Compras ${q(m.compra)}`" />
            </div>
            <small class="text-muted">{{ m.nombre }}</small>
          </div>
        </div>
        <div class="small mt-2">
          <span class="mr-3"><span class="cuadro" style="background: var(--pf-azul)" /> Ventas</span>
          <span><span class="cuadro" style="background: var(--pf-amarillo)" /> Compras</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.barra {
  width: 40%;
  max-width: 18px;
  min-height: 2px;
  border-radius: 3px 3px 0 0;
}
.cuadro {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 4px;
}
</style>
