<script setup>
// Bajas por vencimiento o daño. La pérdida al costo de compra solo la ve el administrador (el backend no la envía a otros).
import { onMounted, reactive, ref } from 'vue'
import { api, avisos, esAdmin } from '../api.js'
import BajaModal from '../components/BajaModal.vue'
import Paginacion from '../components/Paginacion.vue'
import { dmy, fecha, nombrePresentacion, nombreProducto, q } from '../formato.js'

const filtro = reactive({ page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const nueva = ref(false)

async function cargar() {
  try {
    lista.value = await api('/bajas', { query: filtro })
  } catch (e) {
    avisos.error(e)
  }
}
onMounted(cargar)
</script>

<template>
  <div class="card">
    <div class="body">
      <div class="d-flex mb-3">
        <button class="btn btn-primary ml-auto" @click="nueva = true"><i class="zmdi zmdi-plus mr-1" />Nueva baja</button>
      </div>
      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead>
            <tr><th>#</th><th>Fecha</th><th>Producto</th><th>Cantidad</th><th>Ubicación</th><th>Motivo</th><th>Responsable</th><th v-if="esAdmin()" class="text-right">Valor al costo</th></tr>
          </thead>
          <tbody>
            <tr v-for="b in lista.data" :key="b.id">
              <td>{{ b.id }}</td>
              <td>{{ fecha(b.fecha) }}</td>
              <td>
                {{ nombreProducto(b.producto) }}
                <small v-if="b.lote" class="d-block text-muted">Lote vence {{ dmy(b.lote.vencimiento) }}{{ b.lote.codigo ? ` · ${b.lote.codigo}` : '' }}</small>
                <small v-if="b.observaciones" class="d-block text-muted">{{ b.observaciones }}</small>
              </td>
              <td>{{ b.cantidad }} {{ nombrePresentacion(b.presentacion) }}</td>
              <td>{{ b.ubicacion.nombre }}</td>
              <td>
                <span class="badge" :class="{ vencido: 'badge-warning', danado: 'badge-danger', proveedor: 'badge-info' }[b.motivo]">
                  {{ { vencido: 'vencido', danado: 'dañado', proveedor: 'a proveedor' }[b.motivo] }}
                </span>
                <small v-if="b.proveedor" class="d-block text-muted">{{ b.proveedor.empresa }}</small>
              </td>
              <td>{{ b.usuario.nombre }}</td>
              <td v-if="esAdmin()" class="text-right">{{ q(b.perdida) }}</td>
            </tr>
            <tr v-if="!lista.data.length"><td colspan="8" class="text-center text-muted py-4">Sin bajas</td></tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>
  <BajaModal v-if="nueva" @cerrar="nueva = false" @listo="(nueva = false), cargar()" />
</template>
