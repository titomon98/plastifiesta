import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreditosController } from './creditos.controller.js';
import { CreditosService } from './creditos.service.js';
import { CotizacionesController } from './cotizaciones.controller.js';
import { CotizacionesService } from './cotizaciones.service.js';
import { VentasController } from './ventas.controller.js';
import { Abono, Cotizacion, DetalleCotizacion, DetalleVenta, Venta } from './ventas.entities.js';
import { VentasService } from './ventas.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Venta, DetalleVenta, Cotizacion, DetalleCotizacion, Abono])],
  controllers: [VentasController, CotizacionesController, CreditosController],
  providers: [VentasService, CotizacionesService, CreditosService],
  exports: [CreditosService],
})
export class VentasModule {}
