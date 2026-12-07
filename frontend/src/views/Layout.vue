<script setup>
// Estructura de la plantilla Aero de ACYSA (principal.blade.php): sidebar, barra derecha y block-header.
import { computed, onMounted, onUnmounted, reactive, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { api, cerrarSesion, esAdmin, esEncargado, sesion } from '../api.js'
import { desglose, dmy, estadoLote, nombreProducto, q } from '../formato.js'
import logo from '../assets/logo.png'

const route = useRoute()

// Menú tomado de la agrodistribuidora (sidebaradministrador / sidebarvendedor), adaptado a Plastifiesta.
const MENU = [
  { grupo: 'Ventas', icono: 'zmdi-shopping-cart', items: [
    { to: '/venta', texto: 'Nueva venta' },
    { to: '/caja', texto: 'Caja' },
    { to: '/ventas', texto: 'Ventas' },
    { to: '/cotizaciones', texto: 'Cotizaciones' },
    { to: '/creditos', texto: 'Cuentas por cobrar' },
    { to: '/devoluciones', texto: 'Devoluciones', encargado: true },
    { to: '/clientes', texto: 'Clientes' },
  ] },
  { grupo: 'Inventario', icono: 'zmdi-dropbox', items: [
    { to: '/productos', texto: 'Productos' },
    { to: '/existencias', texto: 'Existencias' },
    { to: '/vencimientos', texto: 'Vencimientos', encargado: true },
    { to: '/bajas', texto: 'Bajas y dev. a proveedor', encargado: true },
    { to: '/importar', texto: 'Importar desde Excel', admin: true },
    { to: '/etiquetas', texto: 'Etiquetas', admin: true },
    { to: '/traslados', texto: 'Traslados', admin: true },
    { to: '/categorias', texto: 'Categorías', admin: true },
    { to: '/marcas', texto: 'Marcas', admin: true },
    { to: '/tamanos', texto: 'Tamaños', admin: true },
    { to: '/ubicaciones', texto: 'Ubicaciones', admin: true },
  ] },
  { grupo: 'Compras', icono: 'zmdi-truck', encargado: true, items: [
    { to: '/compras', texto: 'Compras / ingreso', encargado: true },
    { to: '/proveedores', texto: 'Proveedores', admin: true },
  ] },
  { grupo: 'Reportes', icono: 'zmdi-chart', admin: true, items: [{ to: '/reportes', texto: 'Ventas y ganancias' }] },
  { grupo: 'Administración', icono: 'zmdi-accounts-alt', admin: true, items: [{ to: '/usuarios', texto: 'Usuarios' }] },
]
// admin: solo administrador. encargado: administrador o encargado. Sin marca: todos.
const puedeVer = (x) => (x.admin ? esAdmin() : x.encargado ? esEncargado() : true)
const menu = computed(() => MENU.filter(puedeVer).map((g) => ({ ...g, items: g.items.filter(puedeVer) })))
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
// Campana de alertas (como en ACYSA, debajo de cerrar sesión): poca existencia y, con los lotes, vencimientos.
// Se consulta al entrar, al cambiar de pantalla y cada minuto.
const alertas = ref({ pocaExistencia: [], vencimientos: [], creditosVencidos: [] })
const verAlertas = ref(false)
const totalAlertas = computed(() => alertas.value.pocaExistencia.length + alertas.value.vencimientos.length + alertas.value.creditosVencidos.length)
const cargarAlertas = () => api('/alertas').then((a) => (alertas.value = a)).catch(() => {})
let reloj
onMounted(() => {
  cargarAlertas()
  reloj = setInterval(cargarAlertas, 60_000)
})
onUnmounted(() => clearInterval(reloj))
watch(() => route.fullPath, cargarAlertas)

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
      <li class="dropdown" :class="{ show: verAlertas }">
        <a href="#" title="Alertas" @click.prevent="verAlertas = !verAlertas">
          <i class="zmdi zmdi-notifications" />
          <span v-if="totalAlertas" class="contador">{{ totalAlertas }}</span>
        </a>
        <ul class="dropdown-menu slideUp2 alertas" :class="{ show: verAlertas }">
          <li class="header">Alertas</li>
          <li class="body">
            <ul class="menu list-unstyled">
              <li v-for="e in alertas.pocaExistencia" :key="e.id">
                <RouterLink :to="{ path: '/existencias', query: { q: e.producto.nombre } }" @click="verAlertas = false">
                  <div class="icon-circle"><i class="zmdi zmdi-dropbox" /></div>
                  <div class="menu-info">
                    <h4>{{ nombreProducto(e.producto) }}</h4>
                    <p>
                      Quedan {{ desglose(e.cantidad, e.producto.presentaciones, e.producto.unidadBase) }} en {{ e.ubicacion.nombre }}
                      (mínimo {{ desglose(e.producto.existenciaMinima, e.producto.presentaciones, e.producto.unidadBase) }})
                    </p>
                  </div>
                </RouterLink>
              </li>
              <li v-for="l in alertas.vencimientos" :key="`v${l.id}`">
                <RouterLink :to="esEncargado() ? '/vencimientos' : { path: '/existencias', query: { q: l.producto.nombre } }" @click="verAlertas = false">
                  <div class="icon-circle" :class="{ vencido: estadoLote(l.vencimiento).clase === 'badge-danger' }"><i class="zmdi zmdi-calendar-alert" /></div>
                  <div class="menu-info">
                    <h4>{{ nombreProducto(l.producto) }} · {{ estadoLote(l.vencimiento).texto }}</h4>
                    <p>Quedan {{ desglose(l.cantidad, l.producto.presentaciones, l.producto.unidadBase) }} en {{ l.ubicacion.nombre }} (vence {{ dmy(l.vencimiento) }})</p>
                  </div>
                </RouterLink>
              </li>
              <li v-for="v in alertas.creditosVencidos" :key="`c${v.id}`">
                <RouterLink :to="{ path: '/creditos', query: { cliente: v.clienteId } }" @click="verAlertas = false">
                  <div class="icon-circle vencido"><i class="zmdi zmdi-money-off" /></div>
                  <div class="menu-info">
                    <h4>{{ v.cliente.nombre }} debe {{ q(v.saldo) }}</h4>
                    <p>Venta #{{ v.id }}: tenía que pagar el {{ dmy(v.fechaPago) }}</p>
                  </div>
                </RouterLink>
              </li>
              <li v-if="!totalAlertas">
                <a href="#" @click.prevent>
                  <div class="icon-circle ok"><i class="zmdi zmdi-check" /></div>
                  <div class="menu-info"><h4>Sin alertas</h4></div>
                </a>
              </li>
            </ul>
          </li>
        </ul>
      </li>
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
            <button class="btn btn-warning btn-icon campana-movil" type="button" aria-label="Alertas" @click="verAlertas = !verAlertas">
              <i class="zmdi zmdi-notifications" />
              <span v-if="totalAlertas" class="contador">{{ totalAlertas }}</span>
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
