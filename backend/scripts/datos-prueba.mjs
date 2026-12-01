// Datos de prueba para desarrollo: productos del Excel de ejemplo de Dani, catálogos, compras y ventas.
// Productos con presentaciones (tira, ciento, fardo) y sus tres precios cada una.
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

// Productos del Excel "Ejemplo Productos.xlsx" (01/12/2026) con sus presentaciones.
// Correcciones de prueba: servilleta 1,000 por fardo (decía 10,000); bandeja con división 10 paquetes
// por fardo (decía 250); pita 12 por fardo. El Excel no trae costo ni códigos: se inventan.
// Precio: uno solo = precio unidad (menudeo y mayoreo se calculan un poco más bajos); o los tres.
const EXCEL = [
  // nombre, tamaño, marca, unidad base, categoría, vence, [[presentación, unidades, precio(s)]...]
  ['Bandeja', '2P', 'Rapifiesta', 'bandeja', 'Desechables', false, [['Paquete', 50, 10], ['Fardo', 500, 80]]],
  ['Cuchara para caldo', 'Normal', 'Rapifiesta', 'cuchara', 'Desechables', false, [['Paquete', 25, 6], ['Fardo', 1000, 80]]],
  ['Cuchara normal', 'Normal', 'Chinito', 'cuchara', 'Desechables', false, [['Paquete', 25, 2.5], ['Fardo', 1000, 80]]],
  ['Cuchara para granizada', 'Pequeña', 'Flexy', 'cuchara', 'Desechables', false, [['Paquete', 50, 3.5], ['Fardo', 1000, 50]]],
  ['Vaso duroport', '10 onz', 'Laky', 'vaso', 'Desechables', false, [['Tira', 25, 8], ['Ciento', 100, 30], ['Fardo', 1000, 260]]],
  ['Vaso transparente', '16 onz A', 'Reyma', 'vaso', 'Desechables', false, [['Tira', 25, 13], ['Ciento', 100, 48], ['Fardo', 1000, 440]]],
  ['Vaso duroport', '8 onz', 'Laky', 'vaso', 'Desechables', false, [['Tira', 25, 6], ['Ciento', 100, 22], ['Fardo', 1000, 190]]],
  ['Vaso transparente rojo', '16 onz A', 'Plastifar', 'vaso', 'Desechables', false, [['Tira', 25, 12], ['Ciento', 100, 44], ['Fardo', 1000, 400]]],
  ['Mayonesa', 'Galón', 'McCormick', 'galón', 'Alimentos', true, [['Galón', 1, [140, 137, 135]], ['Caja', 4, [540, 530, 520]]]],
  ['Bolsa de color', '5 libras', 'Chinito', 'bolsa', 'Bolsas', false, [['Ciento', 100, 3], ['Quinientas', 500, 12], ['Fardo', 25000, 525]]],
  // Precios que dio Danny: ciento Q15, quinientas Q65 (Q13 el ciento), fardo Q625 (Q12.50 el ciento).
  ['Bolsa de color', 'Gabacha 3', 'Chinito', 'bolsa', 'Bolsas', false, [['Ciento', 100, [15, 14, 13]], ['Quinientas', 500, [65, 63, 60]], ['Fardo', 5000, [625, 615, 600]]]],
  ['Esencia', 'Normal', 'Castilla', 'frasco', 'Alimentos', true, [['Frasco', 1, [5, 4.75, 4.5]], ['Caja', 24, 105]]],
  ['Tostada', 'Pequeña', 'Preferida', 'tostada', 'Alimentos', true, [['Paquete', 25, 10], ['Fardo', 1000, 360]]],
  ['Servilleta', 'Normal', 'Ardilla', 'servilleta', 'Desechables', false, [['Paquete', 100, 5], ['Fardo', 1000, 35]]],
  ['Bandeja', 'Con división', 'Envaica', 'bandeja', 'Desechables', false, [['Paquete', 25, 10], ['Fardo', 250, 80]]],
  ['Pita', 'Media libra', null, 'rollo', 'Desechables', false, [['Rollo', 1, [5, 4.5, 4]], ['Fardo', 12, 35]]],
];
const redondo = (x) => (x >= 4 ? Math.round(x * 4) / 4 : Math.round(x * 20) / 20);
const tresPrecios = (p) => (Array.isArray(p) ? p : [p, redondo(p * 0.93), redondo(p * 0.88)]).map((x) => x.toFixed(2));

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

  // Marcas y tamaños normalizados: cada nombre una sola vez.
  const catalogo = async (ruta, nombres) => {
    const ids = {};
    for (const nombre of new Set(nombres.filter(Boolean))) ids[nombre] = (await api(ruta, { nombre })).id;
    return ids;
  };
  const marcas = await catalogo('/marcas', EXCEL.map((f) => f[2]));
  const tamanos = await catalogo('/tamanos', EXCEL.map((f) => f[1]));

  const productos = [];
  for (const [i, [nombre, tamano, marca, unidadBase, cat, vence, pres]] of EXCEL.entries()) {
    const [, fardo, precioFardo] = pres.at(-1);
    const p = await api('/productos', {
      nombre, unidadBase, marcaId: marcas[marca] ?? null, tamanoId: tamanos[tamano] ?? null,
      descripcion: 'Datos de prueba',
      categoriaId: categorias[cat],
      costo: ((tresPrecios(precioFardo)[2] * 0.8) / fardo).toFixed(6), // 80 % del mayoreo del fardo, por unidad base
      existenciaMinima: fardo * (unidadBase === 'vaso' ? 3 : 1), // alerta con menos de 1 fardo (3 en vasos)
      tieneVencimiento: vence,
      presentaciones: pres.map(([n, unidades, precio], j) => {
        const [precioUnidad, precioMenudeo, precioMayoreo] = tresPrecios(precio);
        // rango 200… = códigos internos, no chocan con códigos de barras reales
        return { nombre: n, unidades, codigo: `200${String(i + 1).padStart(3, '0')}${String(j + 1).padStart(2, '0')}00000`, precioUnidad, precioMenudeo, precioMayoreo };
      }),
    });
    productos.push(p);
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
      detalles: algunos(productos, entre(1, 4)).map((p) => {
        const fardo = p.presentaciones.at(-1);
        return { presentacionId: fardo.id, cantidad: entre(2, 5), costoUnitario: (Number(p.costo) * fardo.unidades).toFixed(2) };
      }),
    });
    fechas.compra.push([c.id, fechaEn(Math.floor((n / 110) * (dias - 2)))]);
  }

  for (let n = 0; n < 140; n++) {
    const detalles = algunos(productos, entre(1, 4)).map((p) => {
      const prs = p.presentaciones;
      if (azar() < 0.1) return { presentacionId: prs.at(-1).id, cantidad: 1, tipoPrecio: azar() < 0.6 ? 'mayoreo' : 'unidad' };
      const cantidad = entre(1, 8);
      return { presentacionId: uno(prs.slice(0, -1)).id, cantidad, tipoPrecio: cantidad >= 4 ? 'menudeo' : 'unidad' };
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
