import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Ubicacion } from '../catalogos/catalogos.entities.js';
import { Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';

/** Existencia de un producto en una ubicación, en unidad base (entero). Solo cambia vía moverExistencia(). */
@Entity('existencias')
@Unique(['productoId', 'ubicacionId'])
export class Existencia {
  @PrimaryGeneratedColumn() id: number;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() ubicacionId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() ubicacion: Ubicacion;
  @Column({ type: 'int', default: 0 }) cantidad: number;
}

export const TIPOS_MOVIMIENTO = [
  'compra',
  'anulacion_compra',
  'venta',
  'anulacion_venta',
  'traslado_salida',
  'traslado_entrada',
  'ajuste',
] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

/** Bitácora de toda variación de existencias (reemplaza los "triggers" de la agrodistribuidora). */
@Entity('movimientos')
@Index(['productoId', 'fecha'])
export class Movimiento {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  @Column({ type: 'enum', enum: TIPOS_MOVIMIENTO }) tipo: TipoMovimiento;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() ubicacionId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() ubicacion: Ubicacion;
  /** Positivo entra, negativo sale. Unidad base. */
  @Column({ type: 'int' }) cantidad: number;
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  /** p. ej. "venta:15", "compra:3", o el motivo del ajuste. */
  @Column({ type: 'varchar', length: 120, nullable: true }) referencia: string | null;
}
