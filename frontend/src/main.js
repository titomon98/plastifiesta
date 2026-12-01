import { createApp } from 'vue'
import './plantilla/css/bootstrap.min.css'
import './plantilla/css/style.min.css'
import './estilos.css'
import App from './App.vue'
import { router } from './router.js'

createApp(App).use(router).mount('#app')
