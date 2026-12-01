import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TrasladosController } from './traslados.controller.js';
import { DetalleTraslado, Traslado } from './traslados.entities.js';
import { TrasladosService } from './traslados.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Traslado, DetalleTraslado])],
  controllers: [TrasladosController],
  providers: [TrasladosService],
})
export class TrasladosModule {}
