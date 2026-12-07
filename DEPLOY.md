# Despliegue – Plastifiesta

Va en el mismo droplet de DigitalOcean que Distribuidora del Sol y De boca en boca (`104.236.254.247`, Ubuntu 24.04, 512 MB + 2 GB de swap).

```
Navegador ──HTTPS──> Nginx ── plastifiesta.party (y plastifiesta.104.236.254.247.sslip.io)
                        ├── /      → /var/www/plastifiesta        (build de Vue)
                        └── /api/  → 127.0.0.1:3003               (NestJS con pm2: plastifiesta-api)
                                          └── MySQL 8 (127.0.0.1:3306, base plastifiesta)
```

| Proyecto | Dirección | Puerto API | Base |
|---|---|---|---|
| Distribuidora del Sol | `104.236.254.247.sslip.io` | 3001 | PostgreSQL |
| De boca en boca | `debocaenboca.104.236.254.247.sslip.io` | 3002 | PostgreSQL |
| **Plastifiesta** | `plastifiesta.party` (también `plastifiesta.104.236.254.247.sslip.io`) | **3003** | **MySQL** |

Todo se compila en su Mac y se sube ya compilado (`deploy/deploy.sh`). En el servidor solo se instalan las dependencias de producción.

En el servidor:

```
/root/plastifiesta/
  backend/      dist/, package.json, node_modules/, .env   (el .env solo existe aquí)
  deploy/       copia de la carpeta deploy/ del repositorio
  respaldos/    respaldos diarios de la base (14 días)
/var/www/plastifiesta/   frontend
```

## Primera vez

### 0. Revisar el servidor

```bash
ssh root@104.236.254.247 'free -h; node -v; ss -ltnp | grep -E ":3003|:3306" || echo "3003 y 3306 libres"'
```

- `node -v` tiene que ser **20.19 o más nuevo** (lo pide TypeORM). Si es más viejo, actualizar Node afecta también a los otros dos sistemas: probarlos después.
- Swap de 2 GB activo.

### 1. Subir la carpeta deploy/ (desde la Mac, en la raíz del repositorio)

```bash
ssh root@104.236.254.247 'mkdir -p /root/plastifiesta/backend' && rsync -az deploy/ root@104.236.254.247:/root/plastifiesta/deploy/
```

### 2. MySQL (en el servidor)

La configuración de bajo consumo se copia **antes** de instalar, para que MySQL arranque ya ajustado (~150 MB en lugar de ~400 MB).

```bash
mkdir -p /etc/mysql/mysql.conf.d
cp /root/plastifiesta/deploy/mysql-bajo-consumo.cnf /etc/mysql/mysql.conf.d/zz-plastifiesta.cnf
apt update && apt install -y mysql-server
systemctl status mysql --no-pager | head -5
```

Crear la base y el usuario (cambie la clave):

```bash
mysql <<'SQL'
CREATE DATABASE plastifiesta CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'plastifiesta'@'localhost' IDENTIFIED BY 'PONGA_UNA_CLAVE_FUERTE';
GRANT ALL PRIVILEGES ON plastifiesta.* TO 'plastifiesta'@'localhost';
SQL
```

MySQL solo escucha en `127.0.0.1`: no hay que abrir nada en el firewall.

### 3. Configuración del backend (en el servidor)

```bash
cp /root/plastifiesta/deploy/env.produccion.ejemplo /root/plastifiesta/backend/.env
chmod 600 /root/plastifiesta/backend/.env
openssl rand -base64 48      # copiar el resultado en JWT_SECRET
nano /root/plastifiesta/backend/.env
```

Completar `DB_PASSWORD` (la del paso 2), `JWT_SECRET` y `ADMIN_PASSWORD` (contraseña inicial de Danny).

### 4. Nginx y HTTPS (en el servidor)

```bash
cp /root/plastifiesta/deploy/nginx-plastifiesta.conf /etc/nginx/sites-available/plastifiesta
ln -sf /etc/nginx/sites-available/plastifiesta /etc/nginx/sites-enabled/plastifiesta
nginx -t && systemctl reload nginx
certbot --nginx -d plastifiesta.party -d www.plastifiesta.party -d plastifiesta.104.236.254.247.sslip.io
```

El dominio `plastifiesta.party` está en Cloudflare. Sus registros DNS (`A @` y `A www` → `104.236.254.247`) van en **DNS only** (nube gris) para que certbot pueda emitir el certificado. Si después se activa el proxy de Cloudflare (nube naranja), el modo SSL/TLS tiene que ser **Full (strict)**; con "Flexible" la página entra en un ciclo de redirecciones.

### 5. Primer despliegue (desde la Mac)

```bash
bash deploy/deploy.sh
```

Al arrancar por primera vez, el backend crea las tablas (migraciones), el usuario de Danny y la ubicación "Principal". El script deja `plastifiesta-api` guardado en pm2. Si `pm2 startup` no estaba configurado en el servidor, correr `pm2 startup` una vez y ejecutar la línea que imprime.

### 6. Respaldo diario (en el servidor)

```bash
(crontab -l 2>/dev/null; echo '0 8 * * * bash /root/plastifiesta/deploy/respaldo.sh >> /root/plastifiesta/respaldos/respaldo.log 2>&1') | crontab -
```

Corre a las 2:00 a. m. de Guatemala y guarda 14 días en `/root/plastifiesta/respaldos/`. Esos respaldos viven en el mismo servidor: para no perderlos si el droplet falla, bajar uno de vez en cuando a la Mac:

```bash
rsync -az root@104.236.254.247:/root/plastifiesta/respaldos/ ~/Respaldos/plastifiesta/
```

### 7. Entrar

`https://plastifiesta.party` con `danny` y la contraseña de `ADMIN_PASSWORD`. Cambiarla de inmediato y crear un usuario por cada vendedor.

## Actualizar (cada vez)

Desde la Mac, en la raíz del repositorio:

```bash
bash deploy/deploy.sh
```

Compila, saca un respaldo de la base, sube backend y frontend, instala dependencias y reinicia. Si hay migraciones nuevas, corren solas al arrancar.

## Cambios en las tablas (migraciones)

Desarrollo y producción usan migraciones (`DB_SYNC=false`). Al cambiar una entidad:

```bash
cd backend
npm run migracion:generar -- src/migrations/NombreDelCambio
```

Revisar el archivo generado, reiniciar el backend local (aplica la migración) y subirla con el resto del código. En producción la aplica `deploy.sh` al reiniciar.

## Útil

- Logs: `pm2 logs plastifiesta-api`. Estado: `pm2 status`.
- Memoria: `free -h`. MySQL: `systemctl status mysql`.
- Hora de MySQL: tiene que ser UTC, porque el backend lee las fechas como UTC (si no, las ventas salen con 6 horas de diferencia). Revisar con `mysql -e 'SELECT @@global.time_zone, @@system_time_zone'`: debe decir `+00:00` o `UTC`. Si no, copiar de nuevo `deploy/mysql-bajo-consumo.cnf` (ya trae `default-time-zone = '+00:00'`) y `systemctl restart mysql`.
- Restaurar un respaldo: `gunzip -c /root/plastifiesta/respaldos/ARCHIVO.sql.gz | mysql plastifiesta`.
