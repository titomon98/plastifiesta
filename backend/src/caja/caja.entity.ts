import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity.js';

/**
 * Turno de la caja del negocio (una sola gaveta): se abre con fondo inicial y se cierra contando el efectivo.
 * Todos los que atienden venden en la caja abierta; cada venta guarda quién la hizo.
 * Los totales se guardan al cerrar (lo que se anule después no cambia un cierre ya hecho).
 */
@Entity('cajas')
export class Caja {
  @PrimaryGeneratedColumn() id: number;
  /** Quién abrió la caja. */
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  /** Quién la cerró (contó el efectivo). */
  @Column({ type: 'int', nullable: true }) cerradaPorId: number | null;
  @ManyToOne(() => Usuario) @JoinColumn() cerradaPor: Usuario | null;
  @CreateDateColumn() apertura: Date;
  @Column({ type: 'datetime', nullable: true }) cierre: Date | null;
  @Column({ type: 'enum', enum: ['abierta', 'cerrada'], default: 'abierta' }) estado: 'abierta' | 'cerrada';
  /** true mientras está abierta, null al cerrar: la llave única impide tener dos cajas abiertas. */
  @Column({ type: 'boolean', nullable: true, unique: true }) abierta: true | null;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) fondoInicial: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) ventasEfectivo: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) ventasTransferencia: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) abonosEfectivo: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) abonosTransferencia: string | null;
  /** Reembolsos de devoluciones de clientes. */
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) devolucionesEfectivo: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) devolucionesTransferencia: string | null;
  /** Fondo + ventas en efectivo + abonos en efectivo − devoluciones en efectivo. */
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) efectivoEsperado: string | null;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) efectivoContado: string | null;
  /** Contado − esperado: negativo = faltante, positivo = sobrante. */
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) diferencia: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) observaciones: string | null;
}
