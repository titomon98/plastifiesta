import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Categoria, Marca, Tamano } from '../catalogos/catalogos.entities.js';

export const TIPOS_PRECIO = ['unidad', 'menudeo', 'mayoreo'] as const;
export type TipoPrecio = (typeof TIPOS_PRECIO)[number];
export const CAMPO_PRECIO = {
  unidad: 'precioUnidad',
  menudeo: 'precioMenudeo',
  mayoreo: 'precioMayoreo',
} as const satisfies Record<TipoPrecio, keyof Presentacion>;

/**
 * Marca, capacidad o tamaño distintos = productos distintos.
 * Las existencias se guardan en la unidad base (unidadBase); se vende y se compra por presentación.
 */
@Entity('productos')
export class Producto {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 120 }) nombre: string;
  /** Marca y tamaño vienen de catálogos (normalizados); se cargan siempre con el producto. */
  @Column({ type: 'int', nullable: true }) marcaId: number | null;
  @ManyToOne(() => Marca, { eager: true }) @JoinColumn() marca: Marca | null;
  /** Tamaño / capacidad, p. ej. "16 onz". No confundir con las presentaciones de venta (tira, paquete, fardo). */
  @Column({ type: 'int', nullable: true }) tamanoId: number | null;
  @ManyToOne(() => Tamano, { eager: true }) @JoinColumn() tamano: Tamano | null;
  /** Nombre de la unidad más pequeña: "vaso", "bolsa", "galón". */
  @Column({ length: 30, default: 'unidad' }) unidadBase: string;
  @Column({ type: 'varchar', length: 255, nullable: true }) descripcion: string | null;
  @Column({ type: 'int', nullable: true }) categoriaId: number | null;
  @ManyToOne(() => Categoria) @JoinColumn() categoria: Categoria | null;
  /**
   * Costo por unidad base, con 6 decimales (una bolsa de un fardo de Q525 / 25,000 cuesta Q0.021).
   * Solo administrador: select:false para que nunca salga en respuestas del vendedor.
   */
  @Column({ type: 'decimal', precision: 16, scale: 6, default: 0, select: false }) costo: string;
  /** Alerta de poca existencia: avisar cuando una ubicación tenga menos de esto (unidad base). 0 = sin alerta. */
  @Column({ type: 'int', default: 0 }) existenciaMinima: number;
  @Column({ default: false }) tieneVencimiento: boolean;
  @Column({ default: true }) activo: boolean;
  @CreateDateColumn() createdAt: Date;
  @OneToMany(() => Presentacion, (p) => p.producto) presentaciones: Presentacion[];
}

/**
 * Forma de vender o comprar un producto (tira, ciento, quinientas, fardo...).
 * Cada una tiene su código de barras y sus tres niveles de precio, y equivale a `unidades` de la unidad base.
 */
@Entity('presentaciones')
export class Presentacion {
  @PrimaryGeneratedColumn() id: number;
  @Column() productoId: number;
  @ManyToOne(() => Producto, (p) => p.presentaciones) @JoinColumn() producto: Producto;
  @Column({ length: 40 }) nombre: string;
  /** Cuántas unidades base trae (fardo de bolsas = 5000). */
  @Column({ type: 'int' }) unidades: number;
  @Column({ type: 'varchar', length: 60, nullable: true, unique: true }) codigo: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) precioUnidad: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) precioMenudeo: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) precioMayoreo: string;
  /** Las que tienen historial no se borran: se desactivan. */
  @Column({ default: true }) activo: boolean;
}
