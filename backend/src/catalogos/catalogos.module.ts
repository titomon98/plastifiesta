import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CategoriasController,
  ClientesController,
  ProveedoresController,
  UbicacionesController,
} from './catalogos.controller.js';
import { Categoria, Cliente, Proveedor, Ubicacion } from './catalogos.entities.js';

@Module({
  imports: [TypeOrmModule.forFeature([Categoria, Ubicacion, Cliente, Proveedor])],
  controllers: [CategoriasController, UbicacionesController, ClientesController, ProveedoresController],
})
export class CatalogosModule {}
