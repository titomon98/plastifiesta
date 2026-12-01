<script setup>
// Estructura de la plantilla Aero de ACYSA (principal.blade.php): sidebar, barra derecha y block-header.
import { computed, onMounted, onUnmounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { cerrarSesion, esAdmin, sesion } from '../api.js'
import logo from '../assets/logo.png'

const route = useRoute()

// Menú tomado de la agrodistribuidora (sidebaradministrador / sidebarvendedor), adaptado a Plastifiesta.
const MENU = [
  { grupo: 'Ventas', icono: 'zmdi-shopping-cart', items: [
    { to: '/venta', texto: 'Nueva venta' },
    { to: '/ventas', texto: 'Ventas' },
    { to: '/clientes', texto: 'Clientes' },
  ] },
  { grupo: 'Inventario', icono: 'zmdi-dropbox', items: [
    { to: '/productos', texto: 'Productos' },
    { to: '/existencias', texto: 'Existencias' },
    { to: '/traslados', texto: 'Traslados', admin: true },
    { to: '/categorias', texto: 'Categorías', admin: true },
    { to: '/ubicaciones', texto: 'Ubicaciones', admin: true },
  ] },
  { grupo: 'Compras', icono: 'zmdi-truck', admin: true, items: [
    { to: '/compras', texto: 'Compras' },
    { to: '/proveedores', texto: 'Proveedores' },
  ] },
  { grupo: 'Administración', icono: 'zmdi-accounts-alt', admin: true, items: [{ to: '/usuarios', texto: 'Usuarios' }] },
]
const menu = computed(() =>
  MENU.filter((g) => !g.admin || esAdmin()).map((g) => ({ ...g, items: g.items.filter((i) => !i.admin || esAdmin()) })),
)
const grupoActual = computed(() => menu.value.find((g) => g.items.some((i) => i.to === route.path)))
const desplegados = reactive({})
watch(grupoActual, (g) => g && (desplegados[g.grupo] = true), { immediate: true })

// Mismo comportamiento que la plantilla: < 1170 px menú de íconos, < 768 px menú oculto que se abre encima.
const ancho = ref(innerWidth)
const medir = () => (ancho.value = innerWidth)
onMounted(() => addEventListener('resize', medir))
onUnmounted(() => {
  removeEventListener('resize', medir)
  document.body.className = ''
})
const celular = computed(() => ancho.value < 768)
const iconos = ref(innerWidth < 1170) // menú reducido a íconos
const abierto = ref(false) // celular: menú abierto encima del contenido
watch(celular, () => (abierto.value = false))
watch(() => route.fullPath, () => (abierto.value = false))

watchEffect(() => {
  document.body.className = [
    'theme-plastifiesta',
    iconos.value && !celular.value && 'ls-toggle-menu',
    ancho.value < 1170 && 'ls-closed',
    abierto.value && 'overlay-open',
  ].filter(Boolean).join(' ')
})
const alternarMenu = () => (celular.value ? (abierto.value = !abierto.value) : (iconos.value = !iconos.value))
</script>

<template>
  <div class="overlay" @click="abierto = false" />

  <aside id="leftsidebar" class="sidebar" :class="{ open: abierto }">
    <div class="navbar-brand">
      <button class="btn-menu ls-toggle-btn" type="button" aria-label="Mostrar u ocultar menú" @click="alternarMenu">
        <i class="zmdi zmdi-menu" />
      </button>
      <RouterLink to="/"><img :src="logo" alt="Plastifiesta" /><span class="m-l-10">Plastifiesta</span></RouterLink>
    </div>
    <div class="menu">
      <ul class="list">
        <li>
          <div class="user-info">
            <RouterLink class="image" to="/"><img :src="logo" alt="" /></RouterLink>
            <div class="detail">
              <h4>{{ sesion.usuario?.nombre }} {{ sesion.usuario?.apellido }}</h4>
              <small>{{ esAdmin() ? 'Administrador' : 'Vendedor / cajero' }}</small>
            </div>
          </div>
        </li>
        <li :class="{ active: route.path === '/' }">
          <RouterLink to="/"><i class="zmdi zmdi-home" /><span>Inicio</span></RouterLink>
        </li>
        <li v-for="g in menu" :key="g.grupo" :class="{ active: g === grupoActual, open: desplegados[g.grupo] }">
          <a class="menu-toggle" :class="{ toggled: desplegados[g.grupo] }" @click="desplegados[g.grupo] = !desplegados[g.grupo]">
            <i class="zmdi" :class="g.icono" /><span>{{ g.grupo }}</span>
          </a>
          <ul class="ml-menu">
            <li v-for="i in g.items" :key="i.to" :class="{ active: route.path === i.to }">
              <RouterLink :to="i.to">{{ i.texto }}</RouterLink>
            </li>
          </ul>
        </li>
        <li>
          <a @click="cerrarSesion"><i class="zmdi zmdi-power" /><span>Cerrar sesión</span></a>
        </li>
      </ul>
    </div>
  </aside>

  <div class="navbar-right">
    <ul class="navbar-nav">
      <li><a href="#" title="Cerrar sesión" @click.prevent="cerrarSesion"><i class="zmdi zmdi-power" /></a></li>
    </ul>
  </div>

  <section class="content">
    <div class="body_scroll">
      <div class="block-header no-print">
        <div class="row">
          <div class="col-12">
            <h2>{{ route.meta.titulo }}</h2>
            <ul class="breadcrumb">
              <li class="breadcrumb-item"><RouterLink to="/"><i class="zmdi zmdi-home" /> Plastifiesta</RouterLink></li>
              <li v-if="grupoActual" class="breadcrumb-item">{{ grupoActual.grupo }}</li>
              <li class="breadcrumb-item active">{{ route.meta.titulo }}</li>
            </ul>
            <button class="btn btn-primary btn-icon mobile_menu" type="button" aria-label="Abrir menú" @click="abierto = !abierto">
              <i class="zmdi zmdi-sort-amount-desc" />
            </button>
          </div>
        </div>
      </div>
      <div class="container-fluid">
        <RouterView :key="route.fullPath" />
      </div>
    </div>
  </section>
</template>
