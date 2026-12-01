import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Proveedor, Ubicacion } from '../catalogos/catalogos.entities.js';
import { Producto } from '../productos/producto.entity.js';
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
  /** Unidad base. */
  @Column({ type: 'int' }) cantidad: number;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) costoUnitario: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) subtotal: string;
}
