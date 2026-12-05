import { digitoVerificador, eanInterno } from './ean.js';

test('EAN-13: dígito verificador y formato interno', () => {
  expect(digitoVerificador('750143120108')).toBe(8); // código real de un vaso Duroport: 7501431201088
  expect(digitoVerificador('400638133393')).toBe(1); // 4006381333931 (ejemplo clásico)
  const c = eanInterno();
  expect(c).toMatch(/^20\d{11}$/);
  expect(Number(c[12])).toBe(digitoVerificador(c.slice(0, 12)));
});
