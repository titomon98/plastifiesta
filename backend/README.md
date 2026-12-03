# Plastifiesta · backend

API REST en NestJS 12 (ESM) + TypeORM + MySQL. Todas las rutas bajo `/api` y protegidas con JWT, salvo `POST /api/auth/login`.

Repositorio: https://github.com/titomon98/plastifiesta

```bash
cp .env.example .env
npm install
npm run start:dev   # desarrollo con recarga
npm run build && npm run start:prod
npm test            # pruebas unitarias (Vitest)
```

## Estructura

| Módulo | Rutas | Viene de (Laravel) |
| --- | --- | --- |
| `auth` | `POST /auth/login`, `GET /auth/me` | `Auth\LoginController` |
| `usuarios` | `/usuarios` (admin) | `EmpleadoController`, `RolController` |
| `catalogos` | `/categorias`, `/marcas`, `/tamanos`, `/ubicaciones`, `/clientes`, `/proveedores` | `CategoriaController`, `LocalidadController`, `ClienteController`, `ProveedorController` |
| `productos` | `/productos` (con sus presentaciones), `/productos/buscar?q=&ubicacionId=` (devuelve presentaciones) | `ProductoController` |
| `inventario` | `/existencias`, `/existencias/ajuste`, `/movimientos`, `/alertas` (poca existencia; vencimientos con los lotes) | `ExistenciaController`, `TriggerController` |
| `compras` | `/compras`, `/compras/:id/anular` (admin) | `CompraController` |
| `ventas` | `/ventas`, `/ventas/:id/anular` | `VentaController` |
| `traslados` | `/traslados`, `/:id/recibir`, `/:id/anular` (admin) | `TransporteController` |
| `dashboard` | `/dashboard` | `DashboardController` |

## Reglas que el código garantiza

- **Existencias**: entero en unidad base por producto y ubicación. Solo cambian a través de `moverExistencia()` ([src/inventario/mover-existencia.ts](src/inventario/mover-existencia.ts)), dentro de la misma transacción que el documento, y cada cambio deja un registro en `movimientos`. Una salida nunca deja existencia negativa.
- **Idempotencia**: ventas y compras aceptan una `clave` (UUID) del navegador; reenviar la misma clave devuelve el registro existente. Anular venta, compra o recibir un traslado solo surte efecto una vez (409 la segunda).
- **Precios**: el vendedor elige `unidad`, `menudeo` o `mayoreo`; el precio lo toma el servidor del producto y queda guardado en `detalle_ventas.tipo_precio`. También se guarda el costo del momento para calcular la ganancia bruta.
- **Presentaciones**: cada producto tiene presentaciones (tira, ciento, fardo…) con su código de barras, cuántas unidades base trae y tres precios. Existencias y costo (`DECIMAL(16,6)` por unidad base) van en unidad base; ventas, compras y traslados guardan la presentación, la cantidad y las unidades.
- **Alertas**: `GET /alertas` se calcula al momento (existencia por ubicación menor que `existenciaMinima`); el frontend la consulta cada minuto. Es REST, sin GraphQL.
- **Privacidad**: `productos.costo` y `detalle_ventas.costo_unitario` son `select: false`; solo las consultas de administrador los agregan. Compras, proveedores, usuarios, movimientos y traslados son solo para administrador (`@SoloAdmin()`).
- **Dinero**: `DECIMAL(12,2)` en MySQL, aritmética en centavos enteros ([src/common/dinero.ts](src/common/dinero.ts)).
- **Fechas**: se guardan en UTC y los reportes las convierten a hora de Guatemala (UTC−6).

## Base de datos

Las tablas salen de migraciones de TypeORM (`src/migrations`), que la app corre al arrancar cuando `DB_SYNC=false` (desarrollo y producción). Al cambiar una entidad: `npm run migracion:generar -- src/migrations/NombreDelCambio`. La conexión está en `src/data-source.ts`. Despliegue: [DEPLOY.md](../DEPLOY.md).
