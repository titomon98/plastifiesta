import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import type { Response } from 'express';
import { DefaultNamingStrategy, QueryFailedError } from 'typeorm';

/** Columnas en snake_case en MySQL (productoId -> producto_id). */
export class SnakeNamingStrategy extends DefaultNamingStrategy {
  private snake(s: string) {
    return s.replace(/([A-Z])/g, '_$1').toLowerCase();
  }
  override columnName(prop: string, custom: string, prefixes: string[]) {
    return custom || this.snake([...prefixes, prop].join('_'));
  }
  override joinColumnName(relation: string, referenced: string) {
    return this.snake(`${relation}_${referenced}`);
  }
}

/** Parámetros comunes de los listados: ?page=1&limit=20&q=texto&activo=true */
export class ListaQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() q?: string;
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  activo?: boolean;
}

export const paginar = (q: ListaQuery) => ({ skip: (q.page - 1) * q.limit, take: q.limit });

export const codigoError = (e: unknown): string | undefined =>
  (e as any)?.code ?? (e as any)?.driverError?.code;

/** Convierte errores de llaves únicas / foráneas de MySQL en 409 legibles. */
@Catch(QueryFailedError)
export class ErroresBdFilter implements ExceptionFilter {
  catch(e: QueryFailedError, host: ArgumentsHost) {
    const codigo = codigoError(e);
    let err: HttpException | undefined;
    if (codigo === 'ER_DUP_ENTRY') err = new ConflictException('Ya existe un registro con ese valor (código o usuario repetido).');
    if (codigo === 'ER_ROW_IS_REFERENCED_2') err = new ConflictException('No se puede eliminar: el registro está en uso.');
    if (!err) throw e;
    host.switchToHttp().getResponse<Response>().status(err.getStatus()).json(err.getResponse());
  }
}
