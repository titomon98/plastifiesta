import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Categoria } from '../catalogos/catalogos.entities.js';

export const TIPOS_PRECIO = ['unidad', 'menudeo', 'mayoreo'] as const;
export type TipoPrecio = (typeof TIPOS_PRECIO)[number];
export const CAMPO_PRECIO = {
  unidad: 'precioUnidad',
  menudeo: 'precioMenudeo',
  mayoreo: 'precioMayoreo',
} as const satisfies Record<TipoPrecio, keyof Producto>;

/**
 * Marca, capacidad o tamaño distintos = productos distintos.
 * Pendiente (módulo 2): presentaciones con equivalencias y código de barras propio.
 */
@Entity('productos')
export class Producto {
  @PrimaryGeneratedColumn() id: number;
  /** Código de barras de la unidad base. */
  @Column({ type: 'varchar', length: 60, nullable: true, unique: true }) codigo: string | null;
  @Column({ length: 120 }) nombre: string;
  @Column({ type: 'varchar', length: 80, nullable: true }) marca: string | null;
  /** Tamaño / capacidad / presentación, p. ej. "500 ml". */
  @Column({ type: 'varchar', length: 80, nullable: true }) presentacion: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) descripcion: string | null;
  @Column({ type: 'int', nullable: true }) categoriaId: number | null;
  @ManyToOne(() => Categoria) @JoinColumn() categoria: Categoria | null;
  /** Solo administrador: select:false para que nunca salga en respuestas del vendedor. */
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0, select: false }) costo: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) precioUnidad: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) precioMenudeo: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) precioMayoreo: string;
  @Column({ default: false }) tieneVencimiento: boolean;
  @Column({ default: true }) activo: boolean;
  @CreateDateColumn() createdAt: Date;
}
