import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module.js';
import { Ubicacion } from './catalogos/catalogos.entities.js';
import { ErroresBdFilter } from './common/bd.js';
import { Usuario } from './usuarios/usuario.entity.js';

/** Primer arranque: crea el administrador (desde .env) y una ubicación inicial. */
async function datosIniciales(ds: DataSource) {
  const log = new Logger('Inicio');
  if ((await ds.getRepository(Usuario).count()) === 0) {
    const { ADMIN_USUARIO: usuario, ADMIN_PASSWORD: password } = process.env;
    if (!usuario || !password) {
      log.warn('No hay usuarios. Defina ADMIN_USUARIO y ADMIN_PASSWORD en .env y reinicie.');
    } else {
      await ds.getRepository(Usuario).insert({
        nombre: 'Administrador',
        usuario,
        password: await bcrypt.hash(password, 10),
        rol: 'admin',
      });
      log.log(`Administrador "${usuario}" creado. Cambie la contraseña desde Usuarios.`);
    }
  }
  if ((await ds.getRepository(Ubicacion).count()) === 0) {
    await ds.getRepository(Ubicacion).insert({ nombre: 'Principal' });
  }
}

const app = await NestFactory.create<NestExpressApplication>(AppModule);
// La importación de productos manda miles de filas en un solo envío.
app.useBodyParser('json', { limit: '5mb' });
app.setGlobalPrefix('api');
app.enableCors({ origin: process.env.FRONTEND_URL?.split(',') ?? true });
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
app.useGlobalFilters(new ErroresBdFilter());
await datosIniciales(app.get(DataSource));
await app.listen(process.env.PORT ?? 3000);
