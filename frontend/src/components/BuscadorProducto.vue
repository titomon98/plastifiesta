<script setup>
// Campo de búsqueda que también recibe el lector de código de barras (funciona como teclado + Enter).
// Devuelve presentaciones (Tira, Fardo…) con su producto y la existencia del producto en la ubicación.
import { ref } from 'vue'
import { api, avisos } from '../api.js'
import { nombrePresentacion, nombreProducto } from '../formato.js'

const props = defineProps({ ubicacionId: [Number, String], grande: Boolean, placeholder: String })
const emit = defineEmits(['elegir'])
const texto = ref('')
const resultados = ref([])
const campo = ref(null)
let espera

async function buscar(enter = false) {
  clearTimeout(espera)
  const t = texto.value.trim()
  if (!t) return (resultados.value = [])
  try {
    resultados.value = await api('/productos/buscar', { query: { q: t, ubicacionId: props.ubicacionId } })
  } catch (e) {
    return avisos.error(e)
  }
  // Escáner: código exacto + Enter agrega directo.
  if (enter && resultados.value.length === 1) elegir(resultados.value[0])
  else if (enter && !resultados.value.length) avisos.error(`No se encontró "${t}"`)
}

function escribir() {
  clearTimeout(espera)
  espera = setTimeout(buscar, 300)
}

function elegir(p) {
  emit('elegir', p)
  texto.value = ''
  resultados.value = []
  campo.value?.focus()
}

defineExpose({ enfocar: () => campo.value?.focus() })
</script>

<template>
  <div class="position-relative">
    <div class="input-group" :class="{ 'input-group-lg': grande }">
      <div class="input-group-prepend"><span class="input-group-text"><i class="zmdi zmdi-scanner" /></span></div>
      <input
        ref="campo"
        v-model="texto"
        class="form-control"
        :placeholder="placeholder ?? 'Escanee el código o escriba el nombre'"
        autocomplete="off"
        @input="escribir"
        @keydown.enter.prevent="buscar(true)"
        @keydown.esc="resultados = []"
      />
    </div>
    <div v-if="resultados.length" class="list-group position-absolute w-100 shadow" style="z-index: 1060; max-height: 320px; overflow-y: auto">
      <button
        v-for="p in resultados"
        :key="p.id"
        type="button"
        class="list-group-item list-group-item-action d-flex justify-content-between"
        @click="elegir(p)"
      >
        <span>
          {{ nombreProducto(p.producto) }} · <b>{{ nombrePresentacion(p) }}</b>
          <small class="text-muted d-block">{{ p.codigo }}</small>
        </span>
        <span v-if="ubicacionId" class="badge align-self-center" :class="p.existencia >= p.unidades ? 'badge-primary' : 'badge-danger'">
          {{ Math.floor(p.existencia / p.unidades).toLocaleString('es-GT') }} disponibles
        </span>
      </button>
    </div>
  </div>
</template>
