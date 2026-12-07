import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Proveedor, Ubicacion } from '../catalogos/catalogos.entities.js';
import { Presentacion, Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';

@Entity('compras')
export class Compra {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  @Column() proveedorId: number;
  @ManyToOne(() => Proveedor) @JoinColumn() proveedor: Proveedor;
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  /** Ubicación donde ingresa la mercadería. */
  @Column() ubicacionId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() ubicacion: Ubicacion;
  @Column({ type: 'varchar', length: 50, nullable: true }) numeroDocumento: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) descripcion: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) total: string;
  @Column({ type: 'enum', enum: ['activa', 'anulada'], default: 'activa' }) estado: 'activa' | 'anulada';
  /** Llave de idempotencia enviada por el cliente: registrar dos veces no duplica la compra. */
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true }) clave: string | null;
  @OneToMany(() => DetalleCompra, (d) => d.compra) detalles: DetalleCompra[];
}

@Entity('detalle_compras')
export class DetalleCompra {
  @PrimaryGeneratedColumn() id: number;
  @Column() compraId: number;
  @ManyToOne(() => Compra, (c) => c.detalles) @JoinColumn() compra: Compra;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() presentacionId: number;
  @ManyToOne(() => Presentacion) @JoinColumn() presentacion: Presentacion;
  /** Cuántas presentaciones llegaron ("2 fardos"). */
  @Column({ type: 'int' }) cantidad: number;
  /** Lo que entró en unidad base (2 fardos de 5,000 = 10,000). */
  @Column({ type: 'int' }) unidades: number;
  /** Solo productos con vencimiento: fecha y número de lote con que entró (utc: ver Lote.vencimiento). */
  @Column({ type: 'date', utc: true, nullable: true }) vencimiento: string | null;
  @Column({ type: 'varchar', length: 40, nullable: true }) lote: string | null;
  /** Costo de una presentación (de un fardo). */
  @Column({ type: 'decimal', precision: 12, scale: 2 }) costoUnitario: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) subtotal: string;
}
