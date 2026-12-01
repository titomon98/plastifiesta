# plastifiesta

Sistema web de inventario, ventas y caja para **Plastifiesta Distribuidora** (Guatemala).

Repositorio: https://github.com/titomon98/plastifiesta

| Carpeta | Qué es |
| --- | --- |
| [`backend/`](backend) | API REST en NestJS 12 + TypeORM + MySQL, autenticación JWT |
| [`frontend/`](frontend) | Vue 3 + Vite + Bootstrap 5 con la identidad visual de Plastifiesta |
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

En el primer arranque el backend crea las tablas (`DB_SYNC=true`), el usuario administrador definido en `ADMIN_USUARIO` / `ADMIN_PASSWORD` y la ubicación "Principal".

## Identidad visual

Colores extraídos del logotipo (variables en [`frontend/src/estilos.css`](frontend/src/estilos.css)):

| Variable | Color | Uso |
| --- | --- | --- |
| `--pf-azul` | `#011a51` | Principal: menú, botones, encabezados |
| `--pf-azul-rey` | `#0641a8` | Enlaces, foco, degradado del login |
| `--pf-dorado` | `#fdc834` | Acentos: botón Cobrar, opción activa del menú |

## Roles

- **Administrador**: todo, incluidos costos, compras, proveedores, ganancias, usuarios y traslados.
- **Vendedor / cajero**: ventas (solo las suyas), clientes, productos y existencias **sin costos**. La restricción se aplica en el backend.
