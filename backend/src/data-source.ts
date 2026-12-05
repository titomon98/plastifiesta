// Conexión a MySQL: la usa la app (app.module) y el CLI de TypeORM para migraciones.
// Desarrollo: DB_SYNC=true deja que TypeORM ajuste las tablas. Producción: DB_SYNC=false y la app
// corre al arrancar las migraciones pendientes de dist/migrations.
import { DataSource, DataSourceOptions } from 'typeorm';
import { SnakeNamingStrategy } from './common/bd.js';

try {
  process.loadEnvFile();
} catch {
  // sin .env: se usan las variables del entorno
}

export const opcionesBd: DataSourceOptions = {
  type: 'mysql',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  // Producción: por el socket de MySQL. Así caching_sha2_password no pide la llave RSA del servidor
  // (por TCP sin TLS falla después de cada reinicio de MySQL). Si está vacío se usa host y puerto.
  socketPath: process.env.DB_SOCKET || undefined,
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME ?? 'plastifiesta',
  synchronize: process.env.DB_SYNC === 'true',
  migrations: [`${import.meta.dirname}/migrations/*.js`],
  migrationsRun: process.env.DB_SYNC !== 'true',
  namingStrategy: new SnakeNamingStrategy(),
  timezone: 'Z', // fechas en UTC; se muestran en hora de Guatemala
  charset: 'utf8mb4_unicode_ci',
};

/** Solo para el CLI (npm run migracion:generar): carga todas las entidades compiladas. */
export default new DataSource({ ...opcionesBd, entities: [`${import.meta.dirname}/**/*.entit{y,ies}.js`] });
