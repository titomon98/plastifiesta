import { numero } from './importar.js';

test('números del Excel: quetzales, miles con coma, vacío y texto', () => {
  expect(numero('Q 1,250.50')).toBe(1250.5);
  expect(numero('Q65')).toBe(65);
  expect(numero(' 12 ')).toBe(12);
  expect(numero('')).toBeNull();
  expect(numero(undefined)).toBeNull();
  expect(numero('doce')).toBeNaN();
});
