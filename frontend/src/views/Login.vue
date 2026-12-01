<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, guardarSesion } from '../api.js'
import logo from '../assets/logo.png'

const router = useRouter()
const usuario = ref('')
const password = ref('')
const error = ref('')
const cargando = ref(false)

async function entrar() {
  error.value = ''
  cargando.value = true
  try {
    guardarSesion(await api('/auth/login', { method: 'POST', body: { usuario: usuario.value, password: password.value } }))
    router.push('/')
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}
</script>

<template>
  <div class="login d-flex align-items-center justify-content-center p-3">
    <form class="card p-4 w-100" style="max-width: 380px" @submit.prevent="entrar">
      <img :src="logo" alt="Plastifiesta" class="d-block mx-auto mb-2" width="170" height="170" />
      <h1 class="h5 text-center mb-4">Sistema de inventario y ventas</h1>
      <label class="form-label" for="usuario">Usuario</label>
      <input id="usuario" v-model.trim="usuario" class="form-control mb-3" autocomplete="username" required autofocus />
      <label class="form-label" for="password">Contraseña</label>
      <input
        id="password"
        v-model="password"
        type="password"
        class="form-control mb-3"
        autocomplete="current-password"
        required
      />
      <div v-if="error" class="alert alert-danger py-2">{{ error }}</div>
      <button class="btn btn-primary btn-lg w-100" :disabled="cargando">
        <span v-if="cargando" class="spinner-border spinner-border-sm mr-2" />Ingresar
      </button>
    </form>
  </div>
</template>

<style scoped>
.login {
  min-height: 100vh;
  background: linear-gradient(160deg, var(--pf-azul), var(--pf-oscuro));
}
.login .card {
  background: #fff;
  border-top: 5px solid var(--pf-amarillo);
  border-radius: 0.5rem;
}
.login h1 {
  color: var(--pf-azul);
}
</style>
