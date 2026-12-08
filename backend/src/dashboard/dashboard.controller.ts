import { Controller, Get } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { UsuarioActual } from '../auth/auth.guard.js';
import { Usuario } from '../usuarios/usuario.entity.js';

// Fechas guardadas en UTC; Guatemala es UTC-6 todo el año.
const GT = (col: string) => `CONVERT_TZ(${col}, '+00:00', '-06:00')`;
const HOY_GT = `DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '-06:00'))`;

@Controller('dashboard')
export class DashboardController {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Admin: resumen del negocio. Los demás: cuántas ventas hicieron hoy, sin el total vendido (ni costos ni ganancias). */
  @Get()
  async resumen(@UsuarioActual() u: Usuario) {
    const hoy = await this.ds.query(
      `SELECT COUNT(*) AS ventas, COALESCE(SUM(total), 0) AS total FROM ventas
       WHERE estado = 'activa' AND DATE(${GT('fecha')}) = ${HOY_GT} ${u.rol === 'admin' ? '' : 'AND usuario_id = ?'}`,
      u.rol === 'admin' ? [] : [u.id],
    );
    if (u.rol !== 'admin') return { hoy: { ventas: hoy[0].ventas } };

    const [ventasPorMes, comprasPorMes, gananciaMes, productos] = await Promise.all([
      this.ds.query(
        `SELECT MONTH(${GT('fecha')}) AS mes, SUM(total) AS total FROM ventas
         WHERE estado = 'activa' AND YEAR(${GT('fecha')}) = YEAR(${HOY_GT}) GROUP BY mes ORDER BY mes`,
      ),
      this.ds.query(
        `SELECT MONTH(${GT('fecha')}) AS mes, SUM(total) AS total FROM compras
         WHERE estado = 'activa' AND YEAR(${GT('fecha')}) = YEAR(${HOY_GT}) GROUP BY mes ORDER BY mes`,
      ),
      this.ds.query(
        `SELECT COALESCE(SUM(d.subtotal - d.costo_unitario * d.cantidad), 0) AS ganancia
         FROM detalle_ventas d JOIN ventas v ON v.id = d.venta_id
         WHERE v.estado = 'activa' AND DATE_FORMAT(${GT('v.fecha')}, '%Y-%m') = DATE_FORMAT(${HOY_GT}, '%Y-%m')`,
      ),
      this.ds.query(`SELECT COUNT(*) AS total FROM productos WHERE activo = 1`),
    ]);
    return {
      hoy: hoy[0],
      ventasPorMes,
      comprasPorMes,
      gananciaMes: gananciaMes[0].ganancia,
      productosActivos: Number(productos[0].total),
    };
  }
}
