import { createRouter, createWebHistory } from 'vue-router'
import { esAdmin, esEncargado, sesion } from './api.js'
import { catalogos } from './catalogos.js'
import Catalogo from './views/Catalogo.vue'
import Layout from './views/Layout.vue'
import Login from './views/Login.vue'

const catalogo = (path, nombre, admin = true) => ({
  path,
  component: Catalogo,
  props: { config: catalogos[nombre] },
  meta: { titulo: catalogos[nombre].titulo, admin },
})

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: Login, meta: { publica: true } },
    { path: '/comprobante/:id', component: () => import('./views/Comprobante.vue') },
    { path: '/recibo/:id', component: () => import('./views/Recibo.vue') },
    {
      path: '/',
      component: Layout,
      children: [
        { path: '', component: () => import('./views/Dashboard.vue'), meta: { titulo: 'Inicio' } },
        { path: 'venta', component: () => import('./views/Venta.vue'), meta: { titulo: 'Nueva venta' } },
        { path: 'ventas', component: () => import('./views/Ventas.vue'), meta: { titulo: 'Ventas' } },
        { path: 'existencias', component: () => import('./views/Existencias.vue'), meta: { titulo: 'Existencias' } },
        catalogo('productos', 'productos', false),
        catalogo('clientes', 'clientes', false),
        catalogo('categorias', 'categorias'),
        catalogo('marcas', 'marcas'),
        catalogo('tamanos', 'tamanos'),
        catalogo('ubicaciones', 'ubicaciones'),
        catalogo('proveedores', 'proveedores'),
        catalogo('usuarios', 'usuarios'),
        { path: 'etiquetas', component: () => import('./views/Etiquetas.vue'), meta: { titulo: 'Etiquetas', admin: true } },
        { path: 'compras', component: () => import('./views/Compras.vue'), meta: { titulo: 'Compras', encargado: true } },
        { path: 'creditos', component: () => import('./views/CuentasPorCobrar.vue'), meta: { titulo: 'Cuentas por cobrar' } },
        { path: 'cotizaciones', component: () => import('./views/Cotizaciones.vue'), meta: { titulo: 'Cotizaciones' } },
        { path: 'cotizacion', component: () => import('./views/Venta.vue'), props: { cotizar: true }, meta: { titulo: 'Nueva cotización' } },
        { path: 'traslados', component: () => import('./views/Traslados.vue'), meta: { titulo: 'Traslados', admin: true } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
  if (!to.meta.publica && !sesion.token) return '/login'
  if (to.meta.admin && !esAdmin()) return '/'
  if (to.meta.encargado && !esEncargado()) return '/'
})
