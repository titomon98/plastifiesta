import { repartirSalida } from './mover-existencia.js';

test('salida automática: primero lo sin fecha, luego lo que vence antes', () => {
  const lotes = [{ id: 7, cantidad: 10 }, { id: 9, cantidad: 20 }]; // ya vienen ordenados por vencimiento
  expect(repartirSalida(5, 3, lotes)).toEqual([{ loteId: null, cantidad: 3 }, { loteId: 7, cantidad: 2 }]);
  expect(repartirSalida(25, 0, lotes)).toEqual([{ loteId: 7, cantidad: 10 }, { loteId: 9, cantidad: 15 }]);
  expect(repartirSalida(4, 6, lotes)).toEqual([{ loteId: null, cantidad: 4 }]);
});

test('salida de un lote exacto (baja o anulación)', () => {
  const lotes = [{ id: 7, cantidad: 10 }];
  expect(repartirSalida(10, 0, lotes, 7)).toEqual([{ loteId: 7, cantidad: 10 }]);
  expect(() => repartirSalida(11, 0, lotes, 7)).toThrow('El lote ya no tiene esa cantidad');
  expect(() => repartirSalida(1, 0, lotes, null)).toThrow('sin fecha');
});
