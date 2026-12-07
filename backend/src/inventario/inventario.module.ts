import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Existencia, Movimiento } from './inventario.entities.js';
import { InventarioController } from './inventario.controller.js';
import { VentasModule } from '../ventas/ventas.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Existencia, Movimiento]), VentasModule],
  controllers: [InventarioController],
})
export class InventarioModule {}
