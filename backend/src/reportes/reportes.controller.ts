import { Controller, Get, Query } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsDateString } from 'class-validator';
import { DataSource } from 'typeorm';
import { SoloAdmin } from '../auth/auth.guard.js';

// Fechas guardadas en UTC; Guatemala es UTC-6 todo el año.
const DIA = (col: string) => `DATE(CONVERT_TZ(${col}, '+00:00', '-06:00'))`;

class PeriodoQuery {
  @IsDateString({ strict: true }) desde: string;
  @IsDateString({ strict: true }) hasta: string;
}

/**
 * Líneas vendidas en el período menos lo devuelto en el período (con signo), para que todo reporte salga neto.
 * Ganancia de una línea = cobrado − costo. Lo devuelto en buen estado regresa su costo; lo dañado no (es pérdida).
 */
const LINEAS = `
  SELECT d.producto_id, d.tipo_precio, d.unidades, d.subtotal AS total, d.costo_unitario * d.cantidad AS costo
    FROM detalle_ventas d JOIN ventas v ON v.id = d.venta_id
   WHERE v.estado = 'activa' AND ${DIA('v.fecha')} BETWEEN ? AND ?
  UNION ALL
  SELECT dd.producto_id, dv.tipo_precio, -dd.unidades, -dd.subtotal,
         -(CASE WHEN dd.buen_estado THEN dd.costo_unitario * dd.cantidad ELSE 0 END)
    FROM detalle_devoluciones dd
    JOIN devoluciones de ON de.id = dd.devolucion_id
    JOIN detalle_ventas dv ON dv.id = dd.detalle_venta_id
   WHERE ${DIA('de.fecha')} BETWEEN ? AND ?`;

/** Reportes de ventas, ganancias y pérdidas: solo administrador (llevan costos). */
@SoloAdmin()
@Controller('reportes')
export class ReportesController {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  @Get()
  async reporte(@Query() { desde, hasta }: PeriodoQuery) {
    const p = [desde, hasta];
    const [resumen, porDia, productos, porTipoPrecio, descartes, cobros] = await Promise.all([
      this.ds.query(
        `SELECT COALESCE(SUM(total), 0) AS vendido, COALESCE(SUM(costo), 0) AS costo, COALESCE(SUM(total - costo), 0) AS ganancia FROM (${LINEAS}) x`,
        [...p, ...p],
      ),
      this.ds.query(
        `SELECT ${DIA('fecha')} AS dia, COUNT(*) AS ventas, SUM(total) AS total FROM ventas
          WHERE estado = 'activa' AND ${DIA('fecha')} BETWEEN ? AND ? GROUP BY dia ORDER BY dia`,
        p,
      ),
      this.ds.query(
        `SELECT p.id, p.nombre, m.nombre AS marca, t.nombre AS tamano, p.unidad_base AS unidadBase,
                SUM(x.unidades) AS unidades, SUM(x.total) AS total, SUM(x.costo) AS costo, SUM(x.total - x.costo) AS ganancia
           FROM (${LINEAS}) x
           JOIN productos p ON p.id = x.producto_id
           LEFT JOIN marcas m ON m.id = p.marca_id
           LEFT JOIN tamanos t ON t.id = p.tamano_id
          GROUP BY p.id ORDER BY total DESC LIMIT 100`,
        [...p, ...p],
      ),
      this.ds.query(
        `SELECT tipo_precio AS tipoPrecio, SUM(total) AS total, SUM(costo) AS costo, SUM(total - costo) AS ganancia
           FROM (${LINEAS}) x GROUP BY tipo_precio`,
        [...p, ...p],
      ),
      // Descartes: bajas por daño o vencimiento, y devoluciones de clientes que vinieron dañadas. Valor al costo de compra.
      this.ds.query(
        `SELECT p.id, p.nombre, p.unidad_base AS unidadBase, x.motivo, SUM(x.unidades) AS unidades, SUM(x.valor) AS valor FROM (
           SELECT producto_id, motivo, unidades, perdida AS valor FROM bajas
            WHERE motivo IN ('vencido', 'danado') AND ${DIA('fecha')} BETWEEN ? AND ?
           UNION ALL
           SELECT dd.producto_id, 'danado', dd.unidades, dd.costo_unitario * dd.cantidad FROM detalle_devoluciones dd
             JOIN devoluciones de ON de.id = dd.devolucion_id
            WHERE NOT dd.buen_estado AND ${DIA('de.fecha')} BETWEEN ? AND ?
         ) x JOIN productos p ON p.id = x.producto_id
         GROUP BY p.id, x.motivo ORDER BY valor DESC`,
        [...p, ...p],
      ),
      this.ds.query(
        `SELECT
           (SELECT COALESCE(SUM(total), 0) FROM ventas WHERE estado = 'activa' AND tipo_pago = 'contado' AND metodo_pago = 'efectivo' AND ${DIA('fecha')} BETWEEN ? AND ?) AS efectivo,
           (SELECT COALESCE(SUM(total), 0) FROM ventas WHERE estado = 'activa' AND tipo_pago = 'contado' AND metodo_pago = 'transferencia' AND ${DIA('fecha')} BETWEEN ? AND ?) AS transferencia,
           (SELECT COALESCE(SUM(total), 0) FROM ventas WHERE estado = 'activa' AND tipo_pago = 'credito' AND ${DIA('fecha')} BETWEEN ? AND ?) AS credito,
           (SELECT COALESCE(SUM(monto), 0) FROM abonos WHERE estado = 'activo' AND ${DIA('fecha')} BETWEEN ? AND ?) AS abonos,
           (SELECT COALESCE(SUM(total), 0) FROM devoluciones WHERE ${DIA('fecha')} BETWEEN ? AND ?) AS devoluciones`,
        [...p, ...p, ...p, ...p, ...p],
      ),
    ]);
    const dia = (d: Date | string) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);
    return {
      resumen: { ...resumen[0], ...cobros[0] },
      porDia: porDia.map((x: { dia: Date | string }) => ({ ...x, dia: dia(x.dia) })),
      productos,
      porTipoPrecio,
      descartes,
    };
  }
}
