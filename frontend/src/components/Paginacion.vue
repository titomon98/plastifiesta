<script setup>
import { computed } from 'vue'
const props = defineProps({ total: Number, page: Number, limit: Number })
const emit = defineEmits(['cambiar'])
const paginas = computed(() => Math.max(1, Math.ceil((props.total ?? 0) / (props.limit || 1))))
</script>

<template>
  <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-2 small">
    <span class="text-muted">{{ total ?? 0 }} registros</span>
    <div class="btn-group" v-if="paginas > 1">
      <button class="btn btn-sm btn-outline-primary" :disabled="page <= 1" @click="emit('cambiar', page - 1)">
        <i class="zmdi zmdi-chevron-left" />
      </button>
      <span class="btn btn-sm btn-outline-primary disabled">Página {{ page }} de {{ paginas }}</span>
      <button class="btn btn-sm btn-outline-primary" :disabled="page >= paginas" @click="emit('cambiar', page + 1)">
        <i class="zmdi zmdi-chevron-right" />
      </button>
    </div>
  </div>
</template>
