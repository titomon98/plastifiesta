import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComprasController } from './compras.controller.js';
import { Compra, DetalleCompra } from './compras.entities.js';
import { ComprasService } from './compras.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Compra, DetalleCompra])],
  controllers: [ComprasController],
  providers: [ComprasService],
})
export class ComprasModule {}
