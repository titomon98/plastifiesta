// Datos de prueba para desarrollo: productos del Excel de ejemplo de Dani, catálogos, compras y ventas.
// Las compras y ventas pasan por la API (transacciones, existencias y movimientos reales);
// después se reparten sus fechas entre septiembre y hoy directamente en MySQL.
// Uso (con el backend encendido y la base sin productos): npm run datos:prueba
import mysql from 'mysql2/promise';

process.loadEnvFile(new URL('../.env', import.meta.url));
const API = `http://localhost:${process.env.PORT ?? 3000}/api`;

// Generador con semilla: los mismos datos en cada corrida.
let semilla = 20261201;
const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const entre = (a, b) => a + Math.floor(azar() * (b - a + 1));
const uno = (lista) => lista[Math.floor(azar() * lista.length)];
const algunos = (lista, n) => [...lista].sort(() => azar() - 0.5).slice(0, n);
const dinero = (n) => Math.max(0.01, Math.round(n * 100) / 100).toFixed(2);

let token;
async function api(ruta, body) {
  const r = await fetch(API + ruta, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const datos = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${ruta}: ${r.status} ${JSON.stringify(datos)}`);
  return datos;
}

// Filas del Excel "Ejemplo Productos.xlsx" (01/12/2026), con estas correcciones de prueba:
// servilleta 1,000 por fardo (decía 10,000); bandeja con división 10 paquetes por fardo (decía 250);
// pita 12 por fardo. Los precios del Excel son por paquete y por fardo: aquí se pasan a unidad base.
// unidad = precio unitario / paquete, menudeo = precio por mayor / paquete, mayoreo = precio por fardo / fardo.
const EXCEL = [
  // nombre, presentación, marca, por paquete, por fardo, unitario, por mayor, por fardo, categoría, vence
  ['Bandeja', '2P', 'Rapifiesta', 50, 500, 10, 9, 80, 'Desechables'],
  ['Cuchara para caldo', 'Normal', 'Rapifiesta', 25, 1000, 6, 5, 80, 'Desechables'],
  ['Cuchara normal', 'Normal', 'Chinito', 25, 1000, 2.5, 2.5, 80, 'Desechables'],
  ['Cuchara para granizada', 'Pequeña', 'Flexy', 50, 1000, 3.5, 3, 50, 'Desechables'],
  ['Vaso duroport', '10 onz', 'Laky', 25, 1000, 8, 7, 260, 'Desechables'],
  ['Vaso transparente', '16 onz A', 'Reyma', 25, 1000, 13, 12, 440, 'Desechables'],
  ['Vaso duroport', '8 onz', 'Laky', 25, 1000, 6, 5.5, 190, 'Desechables'],
  ['Vaso transparente rojo', '16 onz A', 'Plastifar', 25, 1000, 12, 11, 400, 'Desechables'],
  ['Mayonesa', 'Galón', 'McCormick', 1, 4, 140, 135, 540, 'Alimentos', true],
  ['Bolsa de color', '5 libras', 'Chinito', 100, 25000, 3, 12 / 5, 525, 'Bolsas'], // por mayor = paquete sellado de 500
  ['Bolsa de color', 'Gabacha 3', 'Chinito', 100, 5000, 15, 65 / 5, 625, 'Bolsas'],
  ['Esencia', 'Normal', 'Castilla', 1, 24, 5, 4.5, 105, 'Alimentos', true],
  ['Tostada', 'Pequeña', 'Preferida', 25, 1000, 10, 9, 360, 'Alimentos', true],
  ['Servilleta', 'Normal', 'Ardilla', 100, 1000, 5, 4, 35, 'Desechables'],
  ['Bandeja', 'Con división', 'Envaica', 25, 250, 10, 9, 80, 'Desechables'],
  ['Pita', 'Media libra', null, 1, 12, 5, 4, 35, 'Desechables'],
];

const CLIENTES = [
  ['Tienda La Bendición', '4521879-3'], ['Comedor Doña Mari', '7845123-1'], ['Granizadas El Oso', 'CF'],
  ['Eventos Alegría', '9632587-4'], ['Abarrotería San José', '3216549-8'], ['Cafetería Central', 'CF'],
  ['Pollo Frito Don Beto', '1597534-6'], ['Colegio Mixto El Saber', '8529637-2'], ['Iglesia Bethel', 'CF'],
  ['Tortillería La Esperanza', '7418529-0'], ['Banquetes Gourmet', '3692581-5'], ['Refaccionaria Lupita', 'CF'],
];
const PROVEEDORES = ['Distribuidora Rapifiesta', 'Importadora Chinito', 'Plásticos Reyma', 'Alimentos McCormick', 'Distribuidora La Económica'];

async function main() {
  token = (await api('/auth/login', { usuario: process.env.ADMIN_USUARIO, password: process.env.ADMIN_PASSWORD })).token;
  if ((await api('/productos?limit=1')).total > 0) throw new Error('Ya hay productos: este script es para una base vacía.');

  const ubicacionId = (await api('/ubicaciones?limit=1')).data[0].id;
  const categorias = {};
  for (const nombre of ['Desechables', 'Bolsas', 'Alimentos']) categorias[nombre] = (await api('/categorias', { nombre })).id;
  const clientes = [];
  for (const [nombre, nit] of CLIENTES) clientes.push(await api('/clientes', { nombre, nit, telefono: `5${entre(1000000, 9999999)}` }));
  const proveedores = [];
  for (const empresa of PROVEEDORES) proveedores.push(await api('/proveedores', { empresa, telefono: `2${entre(1000000, 9999999)}` }));

  const productos = [];
  for (const [i, [nombre, presentacion, marca, paquete, fardo, pu, pm, pf, cat, vence]] of EXCEL.entries()) {
    const mayoreo = pf / fardo;
    const p = await api('/productos', {
      codigo: `2000000${String(i + 1).padStart(5, '0')}0`, // rango 200… = códigos internos, no chocan con códigos reales
      nombre, marca, presentacion,
      descripcion: `Paquete de ${paquete} · fardo/caja de ${fardo} (datos de prueba)`,
      categoriaId: categorias[cat],
      costo: dinero(mayoreo * 0.8), // el Excel no trae costo: 80 % del precio por fardo
      precioUnidad: dinero(pu / paquete),
      precioMenudeo: dinero(pm / paquete),
      precioMayoreo: dinero(mayoreo),
      tieneVencimiento: !!vence,
    });
    productos.push({ ...p, paquete, fardo });
  }

  // Fechas en hora de Guatemala (UTC−6), de 8:00 a 18:00, guardadas en UTC.
  const inicio = Date.UTC(2026, 8, 1);
  const ahora = Date.now();
  const fechaEn = (dia) => new Date(Math.min(inicio + dia * 864e5 + (14 + entre(0, 9)) * 36e5 + entre(0, 59) * 6e4, ahora - 6e4));
  const dias = Math.floor((ahora - inicio) / 864e5);
  const fechas = { compra: [], venta: [] };

  for (let n = 0; n < 110; n++) {
    const c = await api('/compras', {
      proveedorId: uno(proveedores).id, ubicacionId, numeroDocumento: `FAC-${entre(10000, 99999)}`,
      detalles: algunos(productos, entre(1, 4)).map((p) => ({ productoId: p.id, cantidad: p.fardo * entre(2, 5), costoUnitario: p.costo })),
    });
    fechas.compra.push([c.id, fechaEn(Math.floor((n / 110) * (dias - 2)))]);
  }

  for (let n = 0; n < 140; n++) {
    const detalles = algunos(productos, entre(1, 4)).map((p) => {
      const r = azar();
      if (r < 0.1) return { productoId: p.id, cantidad: p.fardo, tipoPrecio: 'mayoreo' };
      const paquetes = entre(1, 8);
      return { productoId: p.id, cantidad: p.paquete * paquetes, tipoPrecio: paquetes >= 4 ? 'menudeo' : 'unidad' };
    });
    const cliente = azar() < 0.35 ? uno(clientes) : null;
    const v = await api('/ventas', { ubicacionId, detalles, ...(cliente && { clienteId: cliente.id, nit: cliente.nit }) });
    fechas.venta.push([v.id, n >= 132 ? fechaEn(dias) : fechaEn(1 + Math.floor((n / 132) * (dias - 1)))]);
  }

  const bd = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, database: process.env.DB_NAME, timezone: 'Z',
  });
  const [[vendedor]] = await bd.query("SELECT id FROM usuarios WHERE rol = 'vendedor' AND activo = 1 LIMIT 1");
  for (const [tipo, lista] of Object.entries(fechas)) {
    for (const [id, fecha] of lista) {
      await bd.query(`UPDATE ${tipo}s SET fecha = ? WHERE id = ?`, [fecha, id]);
      await bd.query('UPDATE movimientos SET fecha = ? WHERE referencia = ?', [fecha, `${tipo}:${id}`]);
      if (tipo === 'venta' && vendedor && id % 5 < 2) {
        // 40 % de las ventas las atiende el vendedor.
        await bd.query('UPDATE ventas SET usuario_id = ? WHERE id = ?', [vendedor.id, id]);
        await bd.query('UPDATE movimientos SET usuario_id = ? WHERE referencia = ?', [vendedor.id, `venta:${id}`]);
      }
    }
  }
  await bd.end();
  console.log(`Listo: ${productos.length} productos, ${clientes.length} clientes, ${proveedores.length} proveedores, ` +
    `${fechas.compra.length} compras y ${fechas.venta.length} ventas.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
