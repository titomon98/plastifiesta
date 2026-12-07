// Importes: MySQL DECIMAL llega como string. La aritmética se hace en centavos enteros, nunca en float.
export const aCentavos = (v: string | number) => Math.round(Number(v) * 100);
export const aQuetzales = (centavos: number) => (centavos / 100).toFixed(2);
export const sumar = (centavos: number[]) => centavos.reduce((a, b) => a + b, 0);

/** Fecha de hoy en Guatemala (UTC-6, sin horario de verano) como aaaa-mm-dd. */
export const hoyGT = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);
