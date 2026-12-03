# plastifiesta

Sistema web de inventario, ventas y caja para **Plastifiesta Distribuidora** (Guatemala).

Repositorio: https://github.com/titomon98/plastifiesta

| Carpeta | Qué es |
| --- | --- |
| [`backend/`](backend) | API REST en NestJS 12 + TypeORM + MySQL, autenticación JWT |
| [`frontend/`](frontend) | Vue 3 + Vite con la plantilla Aero de ACYSA y la paleta de Plastifiesta |
| [`identidad/`](identidad) | Logotipo original entregado por el cliente |
| [`CLAUDE.md`](CLAUDE.md) | Alcance, reglas de negocio y forma de trabajo |

Parte del sistema de la agrodistribuidora (Laravel 5.8 + Vue 2), migrado a dos proyectos independientes.

## Arranque en desarrollo

Requisitos: Node 22+ y MySQL 8+.

```bash
# 1. Base de datos
mysql -u root -p -e "CREATE DATABASE plastifiesta CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 2. Backend (http://localhost:3000/api)
cd backend
cp .env.example .env   # llenar DB_*, JWT_SECRET y ADMIN_PASSWORD
npm install
npm run start:dev

# 3. Frontend (http://localhost:5173)
cd ../frontend
npm install
npm run dev
```

En el primer arranque el backend crea las tablas (migraciones de `backend/src/migrations`), el usuario administrador definido en `ADMIN_USUARIO` / `ADMIN_PASSWORD` y la ubicación "Principal".

Publicar en el servidor: ver [DEPLOY.md](DEPLOY.md) (`bash deploy/deploy.sh`).

## Identidad visual

Plantilla Aero de la agrodistribuidora ACYSA (Bootstrap 4.2, íconos Material Design Iconic, fuente Comfortaa), en [`frontend/src/plantilla`](frontend/src/plantilla), con la paleta acordada con el cliente. **Solo estos colores** (variables en [`frontend/src/estilos.css`](frontend/src/estilos.css)):

| Variable | Color | Uso |
| --- | --- | --- |
| `--pf-azul` | `#011a51` | Principal: botones, encabezados de tablas, menú activo |
| `--pf-amarillo` | `#fdbc28` | Acentos: botón Cobrar, advertencias |
| `--pf-rojo` | `#d94343` | Errores, anular, eliminar |
| `--pf-verde` | `#258653` | Éxito, estados activos |
| `--pf-oscuro` | `#171a21` | Texto y botones neutros |
| `--pf-fondo` | `#f7f8fa` | Fondo |

Responde a computadora (menú completo), tablet (menú de íconos) y celular (menú que se abre encima).

## Roles

- **Administrador**: todo, incluidos costos, compras, proveedores, ganancias, usuarios y traslados.
- **Vendedor / cajero**: ventas (solo las suyas), clientes, productos y existencias **sin costos**. La restricción se aplica en el backend.
