<script setup>
defineProps({ titulo: String, tamano: { type: String, default: '' } })
defineEmits(['cerrar'])
</script>

<template>
  <Teleport to="body">
    <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" @keydown.esc="$emit('cerrar')">
      <div class="modal-dialog" :class="tamano" role="document">
        <div class="modal-content">
          <div class="modal-header">
            <h4 class="modal-title">{{ titulo }}</h4>
            <button type="button" class="close" aria-label="Cerrar" @click="$emit('cerrar')"><span aria-hidden="true">&times;</span></button>
          </div>
          <div class="modal-body"><slot /></div>
          <div v-if="$slots.pie" class="modal-footer"><slot name="pie" /></div>
        </div>
      </div>
    </div>
    <div class="modal-backdrop show" />
  </Teleport>
</template>
