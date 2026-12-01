import { aCentavos, aQuetzales, sumar } from './dinero.js';

test('importes exactos en centavos', () => {
  expect(aCentavos('0.29')).toBe(29);
  expect(aCentavos('8.07') * 3).toBe(2421);
  expect(aQuetzales(sumar([aCentavos('0.10'), aCentavos('0.20')]))).toBe('0.30');
  expect(aQuetzales(aCentavos('1234567.89'))).toBe('1234567.89');
});
