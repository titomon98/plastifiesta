import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Length, Min } from 'class-validator';
import { SoloAdmin, UsuarioActual } from '../auth/auth.guard.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CreditosService } from './creditos.service.js';

class AbonoDto {
  @IsOptional() @IsUUID() clave?: string;
  @IsInt() ventaId: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) monto: number;
  @IsIn(['efectivo', 'transferencia']) metodo: 'efectivo' | 'transferencia';
  @IsOptional() @IsString() @Length(0, 60) referencia?: string;
}
class ResumenQuery {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @Transform(({ value }) => value === true || value === 'true') @IsBoolean() vencidos?: boolean;
}

@Controller('creditos')
export class CreditosController {
  constructor(private readonly svc: CreditosService) {}

  @Get() resumen(@Query() q: ResumenQuery) {
    return this.svc.resumen(q.q, q.vencidos);
  }
  @Get('clientes/:id') cliente(@Param('id', ParseIntPipe) id: number) {
    return this.svc.cliente(id);
  }
  @Get('abonos/:id') recibo(@Param('id', ParseIntPipe) id: number) {
    return this.svc.recibo(id);
  }
  @Post('abonos') abonar(@Body() d: AbonoDto, @UsuarioActual() u: Usuario) {
    return this.svc.abonar(d, u);
  }
  @SoloAdmin() @Patch('abonos/:id/anular') anular(@Param('id', ParseIntPipe) id: number) {
    return this.svc.anularAbono(id);
  }
}
