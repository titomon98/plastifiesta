import { BadRequestException } from '@nestjs/common';
import { aCentavos, aQuetzales } from '../common/dinero.js';
import { CAMPO_PRECIO, type Presentacion, type TipoPrecio } from '../productos/producto.entity.js';

/**
 * Precio de una línea de venta o cotización, en centavos. La lista sale de la presentación según el nivel elegido
 * (no se confía en el navegador). El vendedor puede ajustarlo, pero nunca por debajo del precio mayorista.
 */
export function precioLinea(pr: Presentacion, tipoPrecio: TipoPrecio, precioUnitario?: number) {
  const lista = aCentavos(pr[CAMPO_PRECIO[tipoPrecio]]);
  const precio = precioUnitario == null ? lista : aCentavos(precioUnitario);
  if (precio !== lista && precio < aCentavos(pr.precioMayoreo))
    throw new BadRequestException(`${pr.producto.nombre} (${pr.nombre}): el precio mínimo es Q ${aQuetzales(aCentavos(pr.precioMayoreo))}`);
  return { lista, precio };
}
