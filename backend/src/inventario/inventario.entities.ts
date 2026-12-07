import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Proveedor, Ubicacion } from '../catalogos/catalogos.entities.js';
import { Presentacion, Producto } from '../productos/producto.entity.js';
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
  /** Mercadería que ya estaba sin fecha y se reparte en lotes: sale "sin fecha" y entra al lote (suma cero). */
  'asignacion_lote',
  'baja',
  'devolucion_cliente',
  'devolucion_proveedor',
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
  /** Lote que entró o salió; null = mercadería sin fecha de vencimiento registrada. */
  @Column({ type: 'int', nullable: true }) loteId: number | null;
  @ManyToOne(() => Lote) @JoinColumn() lote: Lote | null;
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  /** p. ej. "venta:15", "compra:3", o el motivo del ajuste. Con índice: al anular se buscan los movimientos del documento. */
  @Index()
  @Column({ type: 'varchar', length: 120, nullable: true }) referencia: string | null;
}

/**
 * Parte de la existencia de un producto en una ubicación con la misma fecha de vencimiento (y número de lote, si trae).
 * La suma de los lotes nunca pasa de la existencia: la diferencia es mercadería "sin fecha".
 * No se borran (las ventas apuntan a ellos); se quedan en cero.
 */
@Entity('lotes')
@Unique(['productoId', 'ubicacionId', 'vencimiento', 'codigo'])
export class Lote {
  @PrimaryGeneratedColumn() id: number;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() ubicacionId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() ubicacion: Ubicacion;
  /** utc: TypeORM lee las columnas date en hora local y en Guatemala las correría un día. */
  @Column({ type: 'date', utc: true }) vencimiento: string;
  /** Número de lote del fabricante; vacío si no trae (no null, para que la llave única funcione). */
  @Column({ length: 40, default: '' }) codigo: string;
  @Column({ type: 'int', default: 0 }) cantidad: number;
}

/** Baja manual por vencimiento o daño: descuenta una sola vez y registra la pérdida al costo de compra. */
@Entity('bajas')
export class Baja {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn() fecha: Date;
  /** Responsable. */
  @Column() usuarioId: number;
  @ManyToOne(() => Usuario) @JoinColumn() usuario: Usuario;
  @Column() productoId: number;
  @ManyToOne(() => Producto) @JoinColumn() producto: Producto;
  @Column() presentacionId: number;
  @ManyToOne(() => Presentacion) @JoinColumn() presentacion: Presentacion;
  @Column() ubicacionId: number;
  @ManyToOne(() => Ubicacion) @JoinColumn() ubicacion: Ubicacion;
  @Column({ type: 'int', nullable: true }) loteId: number | null;
  @ManyToOne(() => Lote) @JoinColumn() lote: Lote | null;
  /** Presentaciones dadas de baja (3 cajas) y su equivalente en unidad base. */
  @Column({ type: 'int' }) cantidad: number;
  @Column({ type: 'int' }) unidades: number;
  /** vencido y dañado son pérdida; proveedor = devolución a proveedor (sale del inventario, no es pérdida). */
  @Column({ type: 'enum', enum: ['vencido', 'danado', 'proveedor'] }) motivo: 'vencido' | 'danado' | 'proveedor';
  @Column({ type: 'int', nullable: true }) proveedorId: number | null;
  @ManyToOne(() => Proveedor) @JoinColumn() proveedor: Proveedor | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) observaciones: string | null;
  /** Valor al costo de compra (costo por unidad base × unidades): la pérdida si fue vencido o dañado. Solo administrador. */
  @Column({ type: 'decimal', precision: 12, scale: 2, select: false }) perdida: string;
  @Column({ type: 'varchar', length: 36, nullable: true, unique: true }) clave: string | null;
}

/** Ajustes generales que cambia el administrador (clave → valor). */
@Entity('configuracion')
export class Configuracion {
  @PrimaryColumn({ length: 60 }) clave: string;
  @Column({ length: 255 }) valor: string;
}
