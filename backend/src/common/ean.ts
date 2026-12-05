// Códigos de barras internos: EAN-13 que empieza con "20" (rango reservado para uso dentro de la tienda,
// no choca con códigos de fábrica). Los 10 dígitos siguientes son al azar; el último es el verificador.
import { randomInt } from 'node:crypto';

export const digitoVerificador = (doce: string) =>
  (10 - ([...doce].reduce((a, d, i) => a + Number(d) * (i % 2 ? 3 : 1), 0) % 10)) % 10;

export const eanInterno = () => {
  const doce = '20' + String(randomInt(0, 1e10)).padStart(10, '0');
  return doce + digitoVerificador(doce);
};
