import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { codigoError } from '../common/bd.js';
import { aCentavos, aQuetzales } from '../common/dinero.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Caja } from './caja.entity.js';

/**
 * La caja abierta del negocio, bloqueada en modo compartido: una venta o un abono se registran en ella
 * y el cierre (que la bloquea para escribir) espera a que terminen.
 */
export async function cajaAbierta(m: EntityManager, para: string) {
  const c = await m.findOne(Caja, { where: { abierta: true }, lock: { mode: 'pessimistic_read' } });
  if (!c) throw new BadRequestException(`Abra la caja para ${para}`);
  return c;
}

/** Cierre a ciegas: quien no es administrador no ve totales, esperado ni diferencia (solo lo que él mismo contó). */
const aCiegas = (c: Caja) => ({
  id: c.id,
  estado: c.estado,
  apertura: c.apertura,
  cierre: c.cierre,
  fondoInicial: c.fondoInicial,
  efectivoContado: c.efectivoContado,
  usuario: c.usuario && { id: c.usuario.id, nombre: c.usuario.nombre },
});

@Injectable()
export class CajaService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Totales en vivo de una caja: ventas de contado y abonos activos, por forma de pago. */
  private async totales(m: EntityManager, c: Caja) {
    const [v] = await m.query(
      `SELECT COALESCE(SUM(CASE WHEN metodo_pago = 'efectivo' THEN total END), 0) AS efectivo,
              COALESCE(SUM(CASE WHEN metodo_pago = 'transferencia' THEN total END), 0) AS transferencia,
              COUNT(*) AS ventas
         FROM ventas WHERE caja_id = ? AND estado = 'activa' AND tipo_pago = 'contado'`,
      [c.id],
    );
    const [a] = await m.query(
      `SELECT COALESCE(SUM(CASE WHEN metodo = 'efectivo' THEN monto END), 0) AS efectivo,
              COALESCE(SUM(CASE WHEN metodo = 'transferencia' THEN monto END), 0) AS transferencia
         FROM abonos WHERE caja_id = ? AND estado = 'activo'`,
      [c.id],
    );
    const [dv] = await m.query(
      `SELECT COALESCE(SUM(CASE WHEN metodo_reembolso = 'efectivo' THEN reembolso END), 0) AS efectivo,
              COALESCE(SUM(CASE WHEN metodo_reembolso = 'transferencia' THEN reembolso END), 0) AS transferencia
         FROM devoluciones WHERE caja_id = ?`,
      [c.id],
    );
    const [cr] = await m.query(`SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS ventas FROM ventas WHERE caja_id = ? AND estado = 'activa' AND tipo_pago = 'credito'`, [c.id]);
    const esperado = aCentavos(c.fondoInicial) + aCentavos(v.efectivo) + aCentavos(a.efectivo) - aCentavos(dv.efectivo);
    return {
      ventasEfectivo: aQuetzales(aCentavos(v.efectivo)),
      ventasTransferencia: aQuetzales(aCentavos(v.transferencia)),
      abonosEfectivo: aQuetzales(aCentavos(a.efectivo)),
      abonosTransferencia: aQuetzales(aCentavos(a.transferencia)),
      devolucionesEfectivo: aQuetzales(aCentavos(dv.efectivo)),
      devolucionesTransferencia: aQuetzales(aCentavos(dv.transferencia)),
      efectivoEsperado: aQuetzales(esperado),
      ventasContado: Number(v.ventas),
      ventasCredito: Number(cr.ventas),
      totalCredito: aQuetzales(aCentavos(cr.total)),
    };
  }

  /** Ventas de la caja por quien atendió (solo administrador, para cuadrar). */
  private porVendedor(c: Caja) {
    return this.ds.query(
      `SELECT u.nombre, COUNT(*) AS ventas,
              COALESCE(SUM(CASE WHEN v.metodo_pago = 'efectivo' THEN v.total END), 0) AS efectivo,
              COALESCE(SUM(CASE WHEN v.metodo_pago = 'transferencia' THEN v.total END), 0) AS transferencia,
              COALESCE(SUM(CASE WHEN v.tipo_pago = 'credito' THEN v.total END), 0) AS credito
         FROM ventas v JOIN usuarios u ON u.id = v.usuario_id
        WHERE v.caja_id = ? AND v.estado = 'activa' GROUP BY u.id, u.nombre ORDER BY u.nombre`,
      [c.id],
    );
  }

  /** La caja abierta (con totales en vivo solo para el administrador), o null. */
  async actual(u: Usuario) {
    const c = await this.ds.getRepository(Caja).findOne({ where: { abierta: true }, relations: { usuario: true } });
    if (!c) return null;
    if (u.rol !== 'admin') return aCiegas(c);
    return { ...c, ...(await this.totales(this.ds.manager, c)), porVendedor: await this.porVendedor(c) };
  }

  async abrir(fondoInicial: number, u: Usuario) {
    try {
      await this.ds.getRepository(Caja).insert({ usuarioId: u.id, abierta: true, fondoInicial: aQuetzales(aCentavos(fondoInicial)) });
    } catch (e) {
      if (codigoError(e) === 'ER_DUP_ENTRY') throw new ConflictException('La caja ya está abierta');
      throw e;
    }
    return this.actual(u);
  }

  /** Cierra una sola vez: guarda los totales, el efectivo contado y el faltante o sobrante. */
  async cerrar(efectivoContado: number, observaciones: string | undefined, u: Usuario) {
    const id = await this.ds.transaction(async (m) => {
      const c = await m.findOne(Caja, { where: { abierta: true }, lock: { mode: 'pessimistic_write' } });
      if (!c) throw new ConflictException('La caja no está abierta');
      const t = await this.totales(m, c);
      const contado = aCentavos(efectivoContado);
      await m.update(Caja, { id: c.id }, {
        estado: 'cerrada',
        abierta: null,
        cerradaPorId: u.id,
        cierre: new Date(),
        ventasEfectivo: t.ventasEfectivo,
        ventasTransferencia: t.ventasTransferencia,
        abonosEfectivo: t.abonosEfectivo,
        abonosTransferencia: t.abonosTransferencia,
        devolucionesEfectivo: t.devolucionesEfectivo,
        devolucionesTransferencia: t.devolucionesTransferencia,
        efectivoEsperado: t.efectivoEsperado,
        efectivoContado: aQuetzales(contado),
        diferencia: aQuetzales(contado - aCentavos(t.efectivoEsperado)),
        observaciones: observaciones?.trim() || null,
      });
      return c.id;
    });
    if (u.rol === 'admin') return this.obtener(id);
    return aCiegas(await this.ds.getRepository(Caja).findOneOrFail({ where: { id }, relations: { usuario: true } }));
  }

  /** Historial de cierres (solo administrador). */
  async listar(page: number, limit: number) {
    const [data, total] = await this.ds.getRepository(Caja).findAndCount({
      relations: { usuario: true, cerradaPor: true },
      order: { id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit };
  }

  async obtener(id: number) {
    const c = await this.ds.getRepository(Caja).findOne({ where: { id }, relations: { usuario: true, cerradaPor: true } });
    if (!c) throw new NotFoundException('Caja no encontrada');
    // Abierta: totales en vivo. Cerrada: los guardados al cerrar, más el conteo de ventas.
    const t = await this.totales(this.ds.manager, c);
    return { ...(c.estado === 'abierta' ? { ...c, ...t } : { ...t, ...c }), porVendedor: await this.porVendedor(c) };
  }
}
