import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { CatalogosModule } from './catalogos/catalogos.module.js';
import { SnakeNamingStrategy } from './common/bd.js';
import { ComprasModule } from './compras/compras.module.js';
import { DashboardController } from './dashboard/dashboard.controller.js';
import { InventarioModule } from './inventario/inventario.module.js';
import { ProductosModule } from './productos/productos.module.js';
import { TrasladosModule } from './traslados/traslados.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';
import { VentasModule } from './ventas/ventas.module.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'mysql',
        host: process.env.DB_HOST ?? 'localhost',
        port: Number(process.env.DB_PORT ?? 3306),
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME ?? 'plastifiesta',
        autoLoadEntities: true,
        // ponytail: synchronize solo en desarrollo; antes de producción generar migraciones de TypeORM.
        synchronize: process.env.DB_SYNC === 'true',
        namingStrategy: new SnakeNamingStrategy(),
        timezone: 'Z', // fechas en UTC; se muestran en hora de Guatemala
        charset: 'utf8mb4_unicode_ci',
      }),
    }),
    AuthModule,
    UsuariosModule,
    CatalogosModule,
    ProductosModule,
    InventarioModule,
    ComprasModule,
    VentasModule,
    TrasladosModule,
  ],
  controllers: [DashboardController],
})
export class AppModule {}
