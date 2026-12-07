import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { CajaModule } from './caja/caja.module.js';
import { CatalogosModule } from './catalogos/catalogos.module.js';
import { ComprasModule } from './compras/compras.module.js';
import { opcionesBd } from './data-source.js';
import { DevolucionesModule } from './devoluciones/devoluciones.module.js';
import { ReportesController } from './reportes/reportes.controller.js';
import { DashboardController } from './dashboard/dashboard.controller.js';
import { InventarioModule } from './inventario/inventario.module.js';
import { ProductosModule } from './productos/productos.module.js';
import { TrasladosModule } from './traslados/traslados.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';
import { VentasModule } from './ventas/ventas.module.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({ ...opcionesBd, autoLoadEntities: true }),
    AuthModule,
    UsuariosModule,
    CatalogosModule,
    ProductosModule,
    InventarioModule,
    ComprasModule,
    VentasModule,
    TrasladosModule,
    CajaModule,
    DevolucionesModule,
  ],
  controllers: [DashboardController, ReportesController],
})
export class AppModule {}
