<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { cerrarSesion, esAdmin, sesion } from '../api.js'
import logo from '../assets/logo.png'

const route = useRoute()
const abierto = ref(false)
watch(() => route.fullPath, () => (abierto.value = false))

// Menú tomado de la agrodistribuidora (sidebaradministrador / sidebarvendedor), adaptado a Plastifiesta.
const MENU = [
  { grupo: 'Ventas', items: [
    { to: '/venta', icono: 'bi-upc-scan', texto: 'Nueva venta' },
    { to: '/ventas', icono: 'bi-receipt', texto: 'Ventas' },
    { to: '/clientes', icono: 'bi-people', texto: 'Clientes' },
  ] },
  { grupo: 'Inventario', items: [
    { to: '/productos', icono: 'bi-box-seam', texto: 'Productos' },
    { to: '/existencias', icono: 'bi-boxes', texto: 'Existencias' },
    { to: '/traslados', icono: 'bi-arrow-left-right', texto: 'Traslados', admin: true },
    { to: '/categorias', icono: 'bi-tags', texto: 'Categorías', admin: true },
    { to: '/ubicaciones', icono: 'bi-geo-alt', texto: 'Ubicaciones', admin: true },
  ] },
  { grupo: 'Compras', admin: true, items: [
    { to: '/compras', icono: 'bi-cart-plus', texto: 'Compras' },
    { to: '/proveedores', icono: 'bi-truck', texto: 'Proveedores' },
  ] },
  { grupo: 'Administración', admin: true, items: [{ to: '/usuarios', icono: 'bi-person-gear', texto: 'Usuarios' }] },
]

const menu = computed(() =>
  MENU.filter((g) => !g.admin || esAdmin()).map((g) => ({ ...g, items: g.items.filter((i) => !i.admin || esAdmin()) })),
)
</script>

<template>
  <aside class="pf-sidebar" :class="{ abierto }">
    <div class="marca"><img :src="logo" alt="" />Plastifiesta</div>
    <div class="px-3 py-2 small border-bottom border-light border-opacity-10">
      <i class="bi bi-person-circle me-1" />{{ sesion.usuario?.nombre }} {{ sesion.usuario?.apellido }}
      <div class="text-white-50">{{ esAdmin() ? 'Administrador' : 'Vendedor / cajero' }}</div>
    </div>
    <RouterLink to="/" class="mt-2"><i class="bi bi-speedometer2" />Inicio</RouterLink>
    <template v-for="g in menu" :key="g.grupo">
      <div class="grupo">{{ g.grupo }}</div>
      <RouterLink v-for="i in g.items" :key="i.to" :to="i.to"><i class="bi" :class="i.icono" />{{ i.texto }}</RouterLink>
    </template>
  </aside>
  <div class="pf-velo" @click="abierto = false" />

  <div class="pf-main">
    <header class="pf-topbar d-flex align-items-center gap-2 no-print">
      <button class="btn btn-outline-primary d-lg-none" aria-label="Menú" @click="abierto = !abierto">
        <i class="bi bi-list" />
      </button>
      <h1 class="h5 mb-0 text-primary flex-grow-1">{{ route.meta.titulo }}</h1>
      <button class="btn btn-link text-danger" title="Cerrar sesión" @click="cerrarSesion">
        <i class="bi bi-power fs-5" /><span class="d-none d-sm-inline ms-1">Salir</span>
      </button>
    </header>
    <main class="pf-contenido">
      <RouterView :key="route.fullPath" />
    </main>
  </div>
</template>
