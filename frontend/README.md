# Plastifiesta · frontend

Vue 3 (`<script setup>`) + Vite + Vue Router + SweetAlert2, con la plantilla Aero de ACYSA (Bootstrap 4.2 + Material Design Iconic Font).

Repositorio: https://github.com/titomon98/plastifiesta

```bash
npm install
npm run dev     # http://localhost:5173 (el proxy envía /api a http://localhost:3000)
npm run build   # genera dist/ para publicar
```

En producción, si la API está en otro dominio, definir `VITE_API_URL` (por ejemplo `https://api.midominio.com/api`) antes de `npm run build`.

## Estructura

- `src/plantilla/`: CSS y fuentes de la plantilla de ACYSA, ya con la paleta de Plastifiesta.
- `src/estilos.css`: paleta (variables `--pf-*`) y ajustes sobre la plantilla. No agregar otros colores.
- `views/Layout.vue`: menú lateral de la plantilla (completo ≥ 1170 px, íconos en tablet, desplegable en celular).
- `src/api.js`: llamadas al backend, sesión, avisos.
- `src/catalogos.js` + `views/Catalogo.vue`: una sola pantalla de mantenimiento configurable (categorías, ubicaciones, clientes, proveedores, usuarios, productos, marcas, tamaños). El formulario de producto agrega `components/Presentaciones.vue` (lógica en `src/presentaciones.js`): "Fardo trae 10 Quinientas" y el sistema calcula las unidades.
- `views/Layout.vue`: campana de alertas debajo de cerrar sesión (en celular, junto al botón del menú); consulta `/api/alertas` cada minuto.
- `src/formato.js`: `desglose()` muestra existencias como "4 Fardo + 7 Quinientas + 20 bolsa".
- `views/Venta.vue`: mostrador con lector de código de barras (el lector escribe en el campo y envía Enter), los tres precios visibles y cálculo de vuelto.
- `views/Comprobante.vue`: comprobante imprimible con el logo (no es factura).
- `views/Compras.vue`, `Traslados.vue`, `Existencias.vue`, `Ventas.vue`, `Dashboard.vue`.
