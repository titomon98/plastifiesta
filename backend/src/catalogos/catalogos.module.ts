import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CategoriasController,
  ClientesController,
  MarcasController,
  ProveedoresController,
  TamanosController,
  UbicacionesController,
} from './catalogos.controller.js';
import { Categoria, Cliente, Marca, Proveedor, Tamano, Ubicacion } from './catalogos.entities.js';

@Module({
  imports: [TypeOrmModule.forFeature([Categoria, Marca, Tamano, Ubicacion, Cliente, Proveedor])],
  controllers: [CategoriasController, MarcasController, TamanosController, UbicacionesController, ClientesController, ProveedoresController],
})
export class CatalogosModule {}
