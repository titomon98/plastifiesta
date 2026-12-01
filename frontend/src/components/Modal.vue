<script setup>
defineProps({ titulo: String, tamano: { type: String, default: '' } })
defineEmits(['cerrar'])
</script>

<template>
  <Teleport to="body">
    <div class="modal d-block" tabindex="-1" role="dialog" aria-modal="true" @keydown.esc="$emit('cerrar')">
      <div class="modal-dialog modal-dialog-scrollable modal-fullscreen-sm-down" :class="tamano">
        <div class="modal-content">
          <div class="modal-header bg-primary text-white">
            <h2 class="modal-title h5">{{ titulo }}</h2>
            <button type="button" class="btn-close btn-close-white" aria-label="Cerrar" @click="$emit('cerrar')" />
          </div>
          <div class="modal-body"><slot /></div>
          <div v-if="$slots.pie" class="modal-footer"><slot name="pie" /></div>
        </div>
      </div>
    </div>
    <div class="modal-backdrop show" />
  </Teleport>
</template>
