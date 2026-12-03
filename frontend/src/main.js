import { createApp } from 'vue'
import './plantilla/css/bootstrap.min.css'
import './plantilla/css/style.min.css'
import './estilos.css'
import App from './App.vue'
import { router } from './router.js'

// v-tarjetas: en celular la tabla se ve como tarjetas; cada celda lleva el título de su columna.
const etiquetar = (tabla) => {
  tabla.classList.add('tabla-tarjetas')
  const titulos = [...tabla.querySelectorAll('thead th')].map((th) => th.textContent.trim())
  for (const tr of tabla.querySelectorAll('tbody tr'))
    [...tr.children].forEach((td, i) => {
      if (td.colSpan === 1) td.dataset.label = titulos[i] ?? ''
    })
}

createApp(App).use(router).directive('tarjetas', { mounted: etiquetar, updated: etiquetar }).mount('#app')
