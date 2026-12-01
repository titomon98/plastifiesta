import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Presentacion, Producto } from './producto.entity.js';
import { ProductosController } from './productos.controller.js';
import { ProductosService } from './productos.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Producto, Presentacion])],
  controllers: [ProductosController],
  providers: [ProductosService],
})
export class ProductosModule {}
