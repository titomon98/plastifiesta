import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CotizacionesController } from './cotizaciones.controller.js';
import { CotizacionesService } from './cotizaciones.service.js';
import { VentasController } from './ventas.controller.js';
import { Cotizacion, DetalleCotizacion, DetalleVenta, Venta } from './ventas.entities.js';
import { VentasService } from './ventas.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Venta, DetalleVenta, Cotizacion, DetalleCotizacion])],
  controllers: [VentasController, CotizacionesController],
  providers: [VentasService, CotizacionesService],
})
export class VentasModule {}
