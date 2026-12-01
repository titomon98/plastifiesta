# Plastifiesta · frontend

Vue 3 (`<script setup>`) + Vite + Vue Router + Bootstrap 5 + Bootstrap Icons + SweetAlert2.

Repositorio: https://github.com/titomon98/plastifiesta

```bash
npm install
npm run dev     # http://localhost:5173 (el proxy envía /api a http://localhost:3000)
npm run build   # genera dist/ para publicar
```

En producción, si la API está en otro dominio, definir `VITE_API_URL` (por ejemplo `https://api.midominio.com/api`) antes de `npm run build`.

## Estructura

- `src/estilos.css`: colores de la marca (variables `--pf-*`) y ajustes sobre Bootstrap.
- `src/api.js`: llamadas al backend, sesión, avisos.
- `src/catalogos.js` + `views/Catalogo.vue`: una sola pantalla de mantenimiento configurable (categorías, ubicaciones, clientes, proveedores, usuarios, productos).
- `views/Venta.vue`: mostrador con lector de código de barras (el lector escribe en el campo y envía Enter), los tres precios visibles y cálculo de vuelto.
- `views/Comprobante.vue`: comprobante imprimible con el logo (no es factura).
- `views/Compras.vue`, `Traslados.vue`, `Existencias.vue`, `Ventas.vue`, `Dashboard.vue`.
