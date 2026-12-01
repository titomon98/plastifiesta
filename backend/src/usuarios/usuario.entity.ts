import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export const ROLES = ['admin', 'vendedor'] as const;
export type Rol = (typeof ROLES)[number];

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 80 }) nombre: string;
  @Column({ length: 80, default: '' }) apellido: string;
  @Column({ length: 45, unique: true }) usuario: string;
  @Column({ select: false }) password: string;
  @Column({ type: 'enum', enum: ROLES, default: 'vendedor' }) rol: Rol;
  @Column({ default: true }) activo: boolean;
  @CreateDateColumn() createdAt: Date;
}
