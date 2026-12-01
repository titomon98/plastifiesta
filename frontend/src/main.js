import { createApp } from 'vue'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.min.css'
import './estilos.css'
import App from './App.vue'
import { router } from './router.js'

createApp(App).use(router).mount('#app')
