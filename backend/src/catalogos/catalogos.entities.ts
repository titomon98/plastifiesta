import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('categorias')
export class Categoria {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 80 }) nombre: string;
  @Column({ default: true }) activo: boolean;
}

/** Marcas normalizadas: "Laky" se escribe una sola vez y todos los productos la eligen. */
@Entity('marcas')
export class Marca {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 80, unique: true }) nombre: string;
  @Column({ default: true }) activo: boolean;
}

/** Tamaño / capacidad normalizado: "16 onz", "Galón", "5 libras"... */
@Entity('tamanos')
export class Tamano {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 80, unique: true }) nombre: string;
  @Column({ default: true }) activo: boolean;
}

/** Antes "localidad" en la agrodistribuidora: bodega, tienda, mostrador... */
@Entity('ubicaciones')
export class Ubicacion {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 80 }) nombre: string;
  @Column({ default: true }) activo: boolean;
}

@Entity('clientes')
export class Cliente {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 120 }) nombre: string;
  @Column({ length: 20, default: 'CF' }) nit: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) telefono: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true }) direccion: string | null;
  /** Crédito: sin límite = el administrador no le puso tope. Solo el administrador lo cambia. */
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) limiteCredito: string | null;
  @Column({ type: 'varchar', length: 120, nullable: true }) fiadorNombre: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) fiadorTelefono: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true }) fiadorDpi: string | null;
  @Column({ default: true }) activo: boolean;
}

@Entity('proveedores')
export class Proveedor {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 150 }) empresa: string;
  @Column({ type: 'varchar', length: 120, nullable: true }) contacto: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) telefono: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true }) direccion: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) descripcion: string | null;
  @Column({ default: true }) activo: boolean;
}
