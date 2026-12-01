import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Like, Repository } from 'typeorm';
import { ListaQuery, paginar } from '../common/bd.js';
import { Rol, Usuario } from './usuario.entity.js';

export interface DatosUsuario {
  nombre: string;
  apellido?: string;
  usuario: string;
  rol: Rol;
  password?: string;
}

@Injectable()
export class UsuariosService {
  constructor(@InjectRepository(Usuario) private readonly repo: Repository<Usuario>) {}

  async listar(q: ListaQuery) {
    const busca = q.q ? Like(`%${q.q}%`) : undefined;
    const activo = q.activo ?? true;
    const where = busca ? [{ activo, nombre: busca }, { activo, usuario: busca }] : { activo };
    const [data, total] = await this.repo.findAndCount({ where, order: { nombre: 'ASC' }, ...paginar(q) });
    return { data, total, page: q.page, limit: q.limit };
  }

  async crear(d: DatosUsuario) {
    if (!d.password) throw new BadRequestException('La contraseña es obligatoria');
    const { identifiers } = await this.repo.insert({ ...d, password: await bcrypt.hash(d.password, 10) });
    return this.repo.findOneByOrFail({ id: identifiers[0].id });
  }

  async actualizar(id: number, d: Partial<DatosUsuario>) {
    const cambios = { ...d, password: d.password ? await bcrypt.hash(d.password, 10) : undefined };
    if (!cambios.password) delete cambios.password;
    const r = await this.repo.update({ id }, cambios);
    if (!r.affected) throw new NotFoundException('Usuario no encontrado');
    return this.repo.findOneByOrFail({ id });
  }

  async cambiarActivo(id: number, activo: boolean, yo: Usuario) {
    if (id === yo.id && !activo) throw new BadRequestException('No puede desactivar su propio usuario');
    const r = await this.repo.update({ id }, { activo });
    if (!r.affected) throw new NotFoundException('Usuario no encontrado');
  }
}
