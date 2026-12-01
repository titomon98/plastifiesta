import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Ubicacion } from '../catalogos/catalogos.entities.js';
import { Presentacion, Producto } from '../productos/producto.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';

export type EstadoTraslado = 'pendiente' | 'recibido' | 'anulado';

/** Traslado entre ubicaciones: se crea pendiente y las existencias se mueven al recibirlo. */
@Entity('traslados')
export class Traslado {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  @Column() origenId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() origen: Ubicacion;
  @Column() destinoId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() destino: Ubicacion;
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  @Column({ type: 'varchar', length: 255, nullable: true }) descripcion: string | null;
  @Column({ type: 'enum', enum: ['pendiente', 'recibido', 'anulado'], default: 'pendiente' }) estado: EstadoTraslado;
  @Column({ type: 'int', nullable: true }) recibidoPorId: number | null;
  @ManyToOne(() => Usuario) @JoinColumn() recibidoPor: Usuario | null;
  @Column({ type: 'datetime', nullable: true }) fechaRecibido: Date | null;
  @OneToMany(() => DetalleTraslado, (d) => d.traslado) detalles: DetalleTraslado[];
}

@Entity('detalle_traslados')
export class DetalleTraslado {
  @PrimaryGeneratedColumn() id: number;
  @Column() trasladoId: number;
  @ManyToOne(() => Traslado, (t) => t.detalles) @JoinColumn() traslado: Traslado;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() presentacionId: number;
  @ManyToOne(() => Presentacion) @JoinColumn() presentacion: Presentacion;
  /** Cuántas presentaciones se envían. */
  @Column({ type: 'int' }) cantidad: number;
  /** Unidades base por presentación al momento de enviar. */
  @Column({ type: 'int' }) unidadesPorPresentacion: number;
  /** Cuántas presentaciones llegaron (traslado incompleto). Null mientras está pendiente. */
  @Column({ type: 'int', nullable: true }) cantidadRecibida: number | null;
}
