import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Existencia, Movimiento } from './inventario.entities.js';
import { InventarioController } from './inventario.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([Existencia, Movimiento])],
  controllers: [InventarioController],
})
export class InventarioModule {}
