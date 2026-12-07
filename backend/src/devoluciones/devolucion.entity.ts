import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Presentacion, Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { DetalleVenta, Venta } from '../ventas/ventas.entities.js';

/**
 * Devolución de un cliente sobre una venta. Lo que viene en buen estado regresa al inventario (al lote de donde salió);
 * lo dañado no regresa y es pérdida al costo. En ventas al crédito primero se rebaja el saldo; el resto se reembolsa.
 */
@Entity('devoluciones')
export class Devolucion {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  @Column() ventaId: number;
  @ManyToOne(() => Venta) @JoinColumn() venta: Venta;
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  /** Caja de donde salió el reembolso (si hubo). */
  @Column({ type: 'int', nullable: true }) cajaId: number | null;
  /** Valor de lo devuelto al precio que se cobró. */
  @Column({ type: 'decimal', precision: 12, scale: 2 }) total: string;
  /** Parte que se rebajó del saldo de una venta al crédito. */
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) aSaldo: string;
  /** Dinero que se le regresó al cliente. */
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) reembolso: string;
  @Column({ type: 'enum', enum: ['efectivo', 'transferencia'], nullable: true }) metodoReembolso: 'efectivo' | 'transferencia' | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) observaciones: string | null;
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true }) clave: string | null;
  @OneToMany(() => DetalleDevolucion, (d) => d.devolucion) detalles: DetalleDevolucion[];
}

@Entity('detalle_devoluciones')
export class DetalleDevolucion {
  @PrimaryGeneratedColumn() id: number;
  @Column() devolucionId: number;
  @ManyToOne(() => Devolucion, (d) => d.detalles) @JoinColumn() devolucion: Devolucion;
  @Column() detalleVentaId: number;
  @ManyToOne(() => DetalleVenta) @JoinColumn() detalleVenta: DetalleVenta;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() presentacionId: number;
  @ManyToOne(() => Presentacion) @JoinColumn() presentacion: Presentacion;
  @Column({ type: 'int' }) cantidad: number;
  @Column({ type: 'int' }) unidades: number;
  /** true: regresa al inventario. false: dañado, no regresa (pérdida al costo). */
  @Column() buenEstado: boolean;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) precioUnitario: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) subtotal: string;
  /** Costo de una presentación (el de la venta). Solo administrador. */
  @Column({ type: 'decimal', precision: 16, scale: 6, select: false }) costoUnitario: string;
}
