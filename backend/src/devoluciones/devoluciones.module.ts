import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DetalleDevolucion, Devolucion } from './devolucion.entity.js';
import { DevolucionesController } from './devoluciones.controller.js';
import { DevolucionesService } from './devoluciones.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Devolucion, DetalleDevolucion])],
  controllers: [DevolucionesController],
  providers: [DevolucionesService],
})
export class DevolucionesModule {}
