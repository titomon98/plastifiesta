import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Cliente, Ubicacion } from '../catalogos/catalogos.entities.js';
import { Presentacion, Producto, TIPOS_PRECIO, type TipoPrecio } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';

@Entity('ventas')
export class Venta {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  /** Sin cliente = consumidor final. */
  @Column({ type: 'int', nullable: true }) clienteId: number | null;
  @ManyToOne(() => Cliente) @JoinColumn() cliente: Cliente | null;
  @Column({ length: 20, default: 'CF' }) nit: string;
  /** Vendedor que registró la venta. */
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  /** Ubicación de donde sale la mercadería. */
  @Column() ubicacionId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() ubicacion: Ubicacion;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) total: string;
  @Column({ type: 'enum', enum: ['activa', 'anulada'], default: 'activa' }) estado: 'activa' | 'anulada';
  @Column({ type: 'varchar', length: 255, nullable: true }) observaciones: string | null;
  /** Llave de idempotencia: confirmar dos veces no duplica la venta ni el descuento de existencias. */
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true }) clave: string | null;
  /** Cotización de la que salió esta venta. */
  @Column({ type: 'int', nullable: true }) cotizacionId: number | null;
  @Column({ type: 'enum', enum: ['contado', 'credito'], default: 'contado' }) tipoPago: 'contado' | 'credito';
  /** Crédito: fecha acordada de pago (utc: ver Cotizacion.validaHasta). */
  @Column({ type: 'date', utc: true, nullable: true }) fechaPago: string | null;
  /** Crédito: lo que falta pagar. Baja con cada abono; contado = 0. */
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) saldo: string;
  /** Caja (turno) en que se registró. Null en ventas anteriores al módulo de caja. */
  @Column({ type: 'int', nullable: true }) cajaId: number | null;
  /** Contado: cómo pagó. Crédito: null (paga con abonos). */
  @Column({ type: 'enum', enum: ['efectivo', 'transferencia'], nullable: true }) metodoPago: 'efectivo' | 'transferencia' | null;
  /** No. de transferencia o boleta. */
  @Column({ type: 'varchar', length: 60, nullable: true }) referenciaPago: string | null;
  @OneToMany(() => DetalleVenta, (d) => d.venta) detalles: DetalleVenta[];
  @OneToMany(() => Abono, (a) => a.venta) abonos: Abono[];
}

/** Pago parcial o total de una venta al crédito. Cada uno es un recibo imprimible. */
@Entity('abonos')
export class Abono {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  @Column() ventaId: number;
  @ManyToOne(() => Venta, (v) => v.abonos) @JoinColumn() venta: Venta;
  @Column() clienteId: number;
  @ManyToOne(() => Cliente) @JoinColumn() cliente: Cliente;
  /** Quién recibió el dinero. */
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) monto: string;
  @Column({ type: 'enum', enum: ['efectivo', 'transferencia'] }) metodo: 'efectivo' | 'transferencia';
  /** No. de boleta o transferencia. */
  @Column({ type: 'varchar', length: 60, nullable: true }) referencia: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) saldoAnterior: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) saldoNuevo: string;
  @Column({ type: 'enum', enum: ['activo', 'anulado'], default: 'activo' }) estado: 'activo' | 'anulado';
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true }) clave: string | null;
  /** Caja de quien recibió el dinero (los abonos en efectivo suman al efectivo esperado del cierre). */
  @Column({ type: 'int', nullable: true }) cajaId: number | null;
}

@Entity('detalle_ventas')
export class DetalleVenta {
  @PrimaryGeneratedColumn() id: number;
  @Column() ventaId: number;
  @ManyToOne(() => Venta, (v) => v.detalles) @JoinColumn() venta: Venta;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() presentacionId: number;
  @ManyToOne(() => Presentacion) @JoinColumn() presentacion: Presentacion;
  /** Cuántas presentaciones (3 tiras). */
  @Column({ type: 'int' }) cantidad: number;
  /** Lo que se descontó en unidad base (3 tiras de 25 = 75): queda fijo aunque luego cambie la presentación. */
  @Column({ type: 'int' }) unidades: number;
  /** Precio que eligió el vendedor (unidad / menudeo / mayoreo): base de los reportes por tipo de precio. */
  @Column({ type: 'enum', enum: TIPOS_PRECIO }) tipoPrecio: TipoPrecio;
  /** Precio del nivel elegido; si difiere de precioUnitario, el vendedor ajustó el precio. */
  @Column({ type: 'decimal', precision: 12, scale: 2 }) precioLista: string;
  /** Precio cobrado (nunca menor al mayorista cuando se ajusta). */
  @Column({ type: 'decimal', precision: 12, scale: 2 }) precioUnitario: string;
  /** Costo de una presentación al momento de vender, para la ganancia bruta. Solo administrador. */
  @Column({ type: 'decimal', precision: 16, scale: 6, select: false }) costoUnitario: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) subtotal: string;
}

/** Cotización: mismos precios que una venta, pero no toca inventario ni caja hasta convertirse en venta. */
@Entity('cotizaciones')
export class Cotizacion {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  @Column({ type: 'int', nullable: true }) clienteId: number | null;
  @ManyToOne(() => Cliente) @JoinColumn() cliente: Cliente | null;
  /** Para quien no está registrado como cliente. */
  @Column({ type: 'varchar', length: 120, nullable: true }) nombreCliente: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true }) telefono: string | null;
  /** utc: TypeORM lee las columnas date en hora local y en Guatemala las correría un día. */
  @Column({ type: 'date', utc: true }) validaHasta: string;
  @Column({ type: 'varchar', length: 255, nullable: true }) observaciones: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) total: string;
  /** "Vencida" no se guarda: es una pendiente con validaHasta en el pasado. */
  @Column({ type: 'enum', enum: ['pendiente', 'convertida', 'anulada'], default: 'pendiente' }) estado: 'pendiente' | 'convertida' | 'anulada';
  @Column({ type: 'int', nullable: true, unique: true }) ventaId: number | null;
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true }) clave: string | null;
  @OneToMany(() => DetalleCotizacion, (d) => d.cotizacion) detalles: DetalleCotizacion[];
}

@Entity('detalle_cotizaciones')
export class DetalleCotizacion {
  @PrimaryGeneratedColumn() id: number;
  @Column() cotizacionId: number;
  @ManyToOne(() => Cotizacion, (c) => c.detalles) @JoinColumn() cotizacion: Cotizacion;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() presentacionId: number;
  @ManyToOne(() => Presentacion) @JoinColumn() presentacion: Presentacion;
  @Column({ type: 'int' }) cantidad: number;
  @Column({ type: 'enum', enum: TIPOS_PRECIO }) tipoPrecio: TipoPrecio;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) precioLista: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) precioUnitario: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) subtotal: string;
}
