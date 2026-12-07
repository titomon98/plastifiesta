import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Baja, Configuracion, Existencia, Lote, Movimiento } from './inventario.entities.js';
import { LotesController } from './lotes.controller.js';
import { LotesService } from './lotes.service.js';
import { InventarioController } from './inventario.controller.js';
import { VentasModule } from '../ventas/ventas.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Existencia, Movimiento, Lote, Baja, Configuracion]), VentasModule],
  controllers: [InventarioController, LotesController],
  providers: [LotesService],
})
export class InventarioModule {}
