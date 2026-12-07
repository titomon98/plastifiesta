import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Cliente } from '../catalogos/catalogos.entities.js';
import { codigoError } from '../common/bd.js';
import { aCentavos, aQuetzales, hoyGT } from '../common/dinero.js';
import { cajaAbierta } from '../caja/caja.service.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Abono, Venta } from './ventas.entities.js';

export interface NuevoAbono {
  clave?: string;
  ventaId: number;
  monto: number;
  metodo: 'efectivo' | 'transferencia';
  referencia?: string;
}

/** Cuentas por cobrar. Todos los roles venden al crédito y reciben abonos; solo el administrador anula abonos. Sin costos. */
@Injectable()
export class CreditosService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Clientes que deben: total pendiente, lo vencido y la próxima fecha de pago. */
  async resumen(q?: string, soloVencidos?: boolean) {
    const hoy = hoyGT();
    const qb = this.ds
      .createQueryBuilder(Venta, 'v')
      .innerJoin('v.cliente', 'c')
      .select(['c.id AS id', 'c.nombre AS nombre', 'c.telefono AS telefono', 'c.fiadorNombre AS fiadorNombre', 'c.limiteCredito AS limiteCredito'])
      .addSelect('SUM(v.saldo)', 'debe')
      .addSelect('SUM(CASE WHEN v.fechaPago < :hoy THEN v.saldo ELSE 0 END)', 'vencido')
      .addSelect('COUNT(*)', 'ventas')
      .addSelect('MIN(v.fechaPago)', 'proximoPago')
      .where("v.estado = 'activa' AND v.tipoPago = 'credito' AND v.saldo > 0")
      .setParameter('hoy', hoy)
      .groupBy('c.id')
      .orderBy('vencido', 'DESC')
      .addOrderBy('debe', 'DESC');
    if (q) qb.andWhere('(c.nombre LIKE :q OR c.nit LIKE :q OR c.fiadorNombre LIKE :q)', { q: `%${q}%` });
    if (soloVencidos) qb.having('vencido > 0');
    const filas = await qb.getRawMany();
    const data = filas.map((f) => ({ ...f, id: Number(f.id), ventas: Number(f.ventas), proximoPago: fechaIso(f.proximoPago) }));
    const total = (campo: 'debe' | 'vencido') => aQuetzales(data.reduce((a, f) => a + aCentavos(f[campo]), 0));
    return { data, debe: total('debe'), vencido: total('vencido') };
  }

  /** Estado de cuenta de un cliente: sus ventas al crédito (las pendientes primero) y todos sus abonos. */
  async cliente(id: number) {
    const cliente = await this.ds.getRepository(Cliente).findOneBy({ id });
    if (!cliente) throw new NotFoundException('Cliente no encontrado');
    const [ventas, abonos] = await Promise.all([
      this.ds.getRepository(Venta).find({
        where: { clienteId: id, tipoPago: 'credito' },
        relations: { usuario: true },
        order: { estado: 'ASC', fechaPago: 'ASC', id: 'ASC' },
      }),
      this.ds.getRepository(Abono).find({ where: { clienteId: id }, relations: { usuario: true }, order: { id: 'DESC' } }),
    ]);
    const debe = ventas.filter((v) => v.estado === 'activa').reduce((a, v) => a + aCentavos(v.saldo), 0);
    return { cliente, debe: aQuetzales(debe), ventas, abonos };
  }

  async recibo(id: number) {
    const a = await this.ds.getRepository(Abono).findOne({ where: { id }, relations: { cliente: true, usuario: true, venta: true } });
    if (!a) throw new NotFoundException('Abono no encontrado');
    return a;
  }

  /** En una transacción con la venta bloqueada: nunca más que el saldo, y la misma clave no abona dos veces. */
  async abonar(d: NuevoAbono, u: Usuario) {
    if (d.clave) {
      const previo = await this.ds.getRepository(Abono).findOneBy({ clave: d.clave });
      if (previo) return this.recibo(previo.id);
    }
    try {
      const id = await this.ds.transaction(async (m) => {
        const caja = await cajaAbierta(m, u, 'recibir abonos');
        const v = await m.findOne(Venta, { where: { id: d.ventaId }, lock: { mode: 'pessimistic_write' } });
        if (!v || v.tipoPago !== 'credito' || v.estado !== 'activa') throw new NotFoundException('Venta al crédito no encontrada o anulada');
        const saldo = aCentavos(v.saldo);
        const monto = aCentavos(d.monto);
        if (saldo <= 0) throw new ConflictException('Esta venta ya está pagada');
        if (monto > saldo) throw new BadRequestException(`El abono pasa del saldo pendiente (Q ${aQuetzales(saldo)})`);
        const nuevo = aQuetzales(saldo - monto);
        await m.update(Venta, { id: v.id }, { saldo: nuevo });
        const { identifiers } = await m.insert(Abono, {
          clave: d.clave ?? null,
          ventaId: v.id,
          clienteId: v.clienteId!,
          usuarioId: u.id,
          monto: aQuetzales(monto),
          metodo: d.metodo,
          referencia: d.referencia?.trim() || null,
          saldoAnterior: aQuetzales(saldo),
          saldoNuevo: nuevo,
          cajaId: caja.id,
        });
        return identifiers[0].id as number;
      });
      return this.recibo(id);
    } catch (e) {
      if (d.clave && codigoError(e) === 'ER_DUP_ENTRY') {
        const previo = await this.ds.getRepository(Abono).findOneBy({ clave: d.clave });
        if (previo) return this.recibo(previo.id);
      }
      throw e;
    }
  }

  /** Solo administrador. Una sola vez; devuelve el monto al saldo de la venta. */
  async anularAbono(id: number) {
    await this.ds.transaction(async (m) => {
      const a = await m.findOneBy(Abono, { id });
      if (!a) throw new NotFoundException('Abono no encontrado');
      const v = await m.findOneOrFail(Venta, { where: { id: a.ventaId }, lock: { mode: 'pessimistic_write' } });
      const r = await m.update(Abono, { id, estado: 'activo' }, { estado: 'anulado' });
      if (!r.affected) throw new ConflictException('El abono ya estaba anulado');
      await m.update(Venta, { id: v.id }, { saldo: aQuetzales(aCentavos(v.saldo) + aCentavos(a.monto)) });
    });
    return this.recibo(id);
  }

  /** Para la campana: ventas al crédito con la fecha acordada vencida y saldo pendiente. */
  vencidas() {
    return this.ds
      .createQueryBuilder(Venta, 'v')
      .innerJoinAndSelect('v.cliente', 'c')
      .where("v.tipoPago = 'credito' AND v.estado = 'activa' AND v.saldo > 0 AND v.fechaPago < :hoy", { hoy: hoyGT() })
      .orderBy('v.fechaPago')
      .getMany();
  }
}

/** MIN() de una columna date llega como Date o como texto según el driver. */
const fechaIso = (f: Date | string | null) => (f instanceof Date ? f.toISOString().slice(0, 10) : f);
