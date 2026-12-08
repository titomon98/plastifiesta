# Plastifiesta – Sistema web de inventario, ventas y caja

Sistema web a la medida para **Plastifiesta**, negocio guatemalteco que vende **productos desechables** (vasos, cubiertos, bolsas, etc.) y también algunos **productos con fecha de vencimiento** (gelatina, chocolate, insumos para granizadas), al por mayor y al detalle.

- **Cliente:** Danny (Dani), ex alumno del desarrollador y emprendedor. Es el dueño y será el **administrador** del sistema.
- **Desarrollador:** Ing. Arturo Monterroso.
- **Idioma:** toda la interfaz y los textos visibles en **español (Guatemala)**. Moneda en quetzales (Q). Fechas `dd/mm/aaaa`. Zona horaria `America/Guatemala`.
- **Por qué existe:** Danny estudia los sábados y su hermana, que antes vigilaba el negocio, ya no podrá hacerlo. Necesita **control** del inventario, las ventas, la caja y el dinero sin estar presente. Los empleados solo venden: no deben ver costos ni ganancias.
- **Plazo:** el desarrollador quiere entregarlo **antes del viernes 11 de diciembre de 2026**. Priorizar el flujo central (ver "Orden de trabajo").

## Base técnica

- **Repositorio:** https://github.com/titomon98/plastifiesta (rama `main`). Dos proyectos: `backend/` y `frontend/`.
- El proyecto parte del **sistema de la agrodistribuidora** del desarrollador (Laravel 5.8 + Vue 2, inventario y ventas), ya migrado a este repositorio: su estructura y módulos se adaptaron aquí y la carpeta original se retiró. Cambiar identidad visual y adaptar reglas de negocio.
- **Stack real (decidido por el desarrollador el 01/12/2026):** backend NestJS 12 + TypeScript (ESM) + TypeORM + **MySQL**, autenticación JWT (`@nestjs/jwt` con guard global y `@SoloAdmin()`); frontend Vue 3 + Vite + Vue Router con la **plantilla Aero de ACYSA** (Bootstrap 4.2, en `frontend/src/plantilla`). Ver `README.md` de cada carpeta.
- Es un **sistema web** (no de escritorio). Accesible desde computadora, tablet y celular. **Requiere conexión a internet**; no se construye modo sin conexión.
- **Despliegue (decidido el 03/12/2026):** mismo droplet que Distribuidora del Sol y De boca en boca (`104.236.254.247`, 512 MB), con **MySQL instalado ahí**, API en el puerto 3003. Dominio: **`plastifiesta.party`** (Cloudflare, desde el 03/12/2026); también responde `plastifiesta.104.236.254.247.sslip.io`. Ver `DEPLOY.md`. Las tablas se cambian con **migraciones** (`DB_SYNC=false`), nunca con `synchronize` en producción.
- Proyecto independiente: su propio repositorio, esquema de base de datos y configuración. No compartir código ni datos con la agrodistribuidora.

## Identidad visual

- Nombre: **Plastifiesta**. El cliente ya entregó el **logotipo**; usarlo en el login, el menú, los comprobantes impresos y el favicon.
- Paleta (entregada por el desarrollador el 01/12/2026): `#011A51` azul, `#FDBC28` amarillo, `#D94343` rojo, `#258653` verde, `#171A21` oscuro y `#F7F8FA` fondo. **Ningún otro color.** Están como variables en `frontend/src/estilos.css` y reemplazan los de la plantilla base.
- Estilo: limpio y práctico. La pantalla de ventas debe ser rápida y con botones grandes, porque se usará en el mostrador.

## Alcance (8 módulos)

### 1. Bodega y compras
- Proveedores y compras con **costo de compra**.
- Entradas, salidas y **traslados entre ubicaciones**; existencias **por ubicación**.
- **Equivalencias de unidades en varios niveles**, configuradas una sola vez por producto (ver reglas de inventario).
- Hecho (07/12/2026): **importador** en Productos → Importar desde Excel (solo administrador). El Excel se guarda como CSV (sin dependencias nuevas): una fila por presentación, plantilla descargable, primero valida y reporta errores por fila y luego importa todo o nada. Crea marcas, tamaños y categorías que falten; el costo de la fila se divide entre las unidades de la presentación; la existencia entra como ajuste "Inventario inicial (importación)".

### 2. Cotizaciones
- Crear, guardar, imprimir y **compartir por WhatsApp** (enlace `wa.me` con el mensaje o PDF listo; **no** usar la API de WhatsApp).
- **Convertir la cotización en venta**; la mercadería se descuenta **solo al confirmar la venta**, nunca al crear la cotización.
- Hecho (07/12/2026): mismo carrito que la venta (tres precios y ajuste con mínimo mayorista), cliente registrado o nombre y teléfono, **vigencia de 15 días** por defecto. PDF carta generado en el navegador (jsPDF); en el celular WhatsApp comparte el PDF, en la computadora se descarga y se abre `wa.me` con el mensaje. Al convertir: si está vigente se respetan los precios cotizados (nunca bajo el mayorista actual); si venció, precios actuales. Se convierte una sola vez. Cualquier rol cotiza; cada quien ve y anula las suyas, el administrador todas.

### 3. Ventas con escáner
- Escanear el código de barras de **cada presentación** o buscar por nombre.
- Registrar fecha, vendedor, caja, cantidad y precio. Calcular el total y el **vuelto** al ingresar el efectivo recibido.
- Precios: ver "Reglas de precios".
- Hecho: venta al contado en **efectivo o transferencia** (con referencia); el comprobante muestra cómo se pagó.

### 4. Caja y cierre diario
- Apertura con **fondo inicial** y registro de quién atiende la caja.
- Cobros en **efectivo** y por **transferencia**.
- Al cierre: comparar **efectivo esperado vs. efectivo contado** y mostrar **faltante o sobrante**.
- Hecho (07/12/2026; cambiado el 08/12/2026 a pedido de Danny): **una sola caja para el negocio** (una gaveta, varios atienden). Cualquiera la abre; sin caja abierta no se vende ni se reciben abonos. Cada venta guarda quién atendió y el administrador ve el desglose por vendedor. Efectivo esperado = fondo + ventas en efectivo + abonos en efectivo − devoluciones pagadas en efectivo.
- **Cierre a ciegas:** el empleado solo escribe el efectivo contado; los totales, el esperado, el faltante o sobrante y el historial de cierres los ve solo el administrador (también en la API). En Inicio los empleados ven cuántas ventas hicieron, no el total vendido.

### 5. Devoluciones y pérdidas
- **Devolución de cliente:** si la mercadería está en buen estado, regresa al inventario disponible.
- **Devolución a proveedor:** se descuenta del inventario.
- **Baja manual** (dañado o vencido): fecha, responsable, motivo y lote cuando corresponda. Al confirmarla descuenta la cantidad **una sola vez** (idempotente) y registra la **pérdida al costo de compra**.
- Hecho (07/12/2026): **Devoluciones** (administrador y encargado) desde la venta: por línea, en buen estado (regresa al mismo lote) o dañado (no regresa y cuenta como descarte al costo). En crédito primero rebaja el saldo; lo demás se reembolsa en efectivo o transferencia desde la caja de quien la registra. Una venta con devoluciones ya no se anula. La **devolución a proveedor** y las bajas van en **Bajas y dev. a proveedor** (motivo vencido, dañado o proveedor); el encargado las registra pero no ve el valor.

### 6. Ventas al crédito y cuentas por cobrar
- Por cliente: monto de la venta, fecha acordada de pago, abonos con fecha y **saldo pendiente**.
- Cada abono actualiza el saldo y genera un **recibo imprimible**.
- Hecho (07/12/2026): selector **Contado / Crédito** en la venta; el crédito exige cliente registrado y fecha acordada (**15 días** por defecto). El cliente guarda los **datos del fiador** (nombre, teléfono, DPI) y un **límite de crédito opcional** que solo pone el administrador; si la venta lo pasa, se rechaza. Todos los roles venden al crédito y reciben abonos (efectivo o transferencia con referencia); solo el administrador anula abonos. Una venta con abonos activos no se anula. Pantalla **Cuentas por cobrar** con estado de cuenta por cliente; los créditos vencidos salen en la campana.

### 7. Alertas de vencimiento
- Hecho (07/12/2026): la compra pide **fecha de vencimiento y lote** en productos con vencimiento; los traslados conservan las fechas. La existencia anterior al sistema queda "sin fecha" y se **reparte en lotes** desde Existencias. Las salidas automáticas usan primero lo sin fecha y luego lo que vence antes (FEFO); anular regresa al mismo lote. Lo vencido **se puede vender** (el aviso es informativo). Pantalla **Vencimientos** (administrador y encargado) y aviso en la campana; los días de aviso (30 por defecto) los cambia el administrador.
- Solo para productos con vencimiento. Al recibirlos se registra **lote, cantidad, ubicación y fecha de vencimiento**.
- Aviso informativo con **un mes de anticipación** (valor inicial, configurable): qué producto revisar, **en qué ubicación** está y **cuántas unidades quedan**.
- El encargado registra la baja cuando retira físicamente el producto (flujo de baja manual).
- Los desechables normales **no** tienen vencimiento.

### 8. Reportes y ganancias
- Ventas del día o de un período y productos más vendidos.
- **Ganancia bruta** por producto y por tipo de precio (unidad, menudeo o mayoreo).
- Reporte de unidades descartadas por daño o vencimiento y su valor **al costo de compra**.
- Hecho (07/12/2026): pantalla **Reportes** (solo administrador, también en la API) por período: vendido, costo y ganancia bruta (descontando devoluciones), ventas por día, productos más vendidos, ganancia por tipo de precio, cobros por método y descartes al costo. Se imprime.

### Usuarios y carga inicial
- Tres roles (el tercero lo pidió Danny el 07/12/2026):
  - **administrador:** acceso completo; es Danny.
  - **encargado:** lo mismo que el vendedor, más **ingreso de mercadería** (compras) **sin costos**: registra proveedor, ubicación y cantidades; la compra toma el último costo del producto y no lo cambia. No anula compras, no edita productos ni precios y no ve proveedores fuera del formulario de compra. También vende al crédito y recibe abonos, registra devoluciones de clientes, bajas y devoluciones a proveedor (sin ver su valor), consulta vencimientos y reparte la existencia sin fecha en lotes.
  - **vendedor/cajero:** ventas, cotizaciones, abrir y cerrar la caja (sin ver sus totales).
- Ver reglas de privacidad.
- **Carga inicial de productos desde un Excel** que enviará el cliente (importador con validación y reporte de errores por fila).

## Reglas de inventario y unidades

- **Guardar las existencias siempre en la unidad más pequeña** (la unidad base, por ejemplo "unidad" de vaso o de bolsa) como número entero. Las presentaciones (tira, paquete, ciento, caja, millar, fardo) son equivalencias que **convierten** hacia la unidad base. Mostrar las existencias en cualquier presentación.
- Las equivalencias son **de varios niveles y por producto**. Ejemplo real de Danny: 1 fardo de bolsas = 10,000 unidades = 20 paquetes de 500; 1 paquete de 500 = 5 paquetes de 100. Otro ejemplo: 40 tiras de 25 = 1,000 vasos.
- Al comprar se ingresa en la presentación en que llegó ("2 fardos") y el sistema convierte. **Nadie debe calcular a mano.**
- Cada **presentación tiene su propio código de barras**. Escanear una presentación vende esa presentación y descuenta su equivalente en unidad base.
- Lo que no trae código de fábrica (05/12/2026): el botón **Generar** crea un EAN-13 interno que empieza con `20`, y en **Inventario → Etiquetas** se imprime la hoja de etiquetas (JsBarcode). El código es opcional; sin él se vende buscando por nombre.
- Se puede vender en cualquier presentación configurada. Hay que confirmar si hará falta una presentación como "medio fardo".
- **Precios por presentación (confirmado por el desarrollador el 01/12/2026):** cada presentación (ciento, quinientas, fardo...) tiene **sus propios tres niveles** de precio: unidad, menudeo y mayoreo.
- **Cómo vende Danny (mensaje del 01/12/2026):** nadie vende unidades sueltas; se vende por presentación y **cada presentación tiene su propio precio**.
  - Bolsas: ciento a Q15; paquete de 500 ("las quinientas") a Q65 (sale a Q13 el ciento); fardo de 5,000 = 10 paquetes de 500 a Q625 (sale a Q12.50 el ciento). Otro fardo de bolsas trae 25,000 = 50 paquetes de 500.
  - Vasos: paquete/tira de 25, ciento y millar (el millar ya es el fardo).
  - Cubiertos: 1 bulto = 10 paquetes de mil.
  - Al recibir mercadería quiere ingresar "1 bulto" y que el sistema convierta solo; no escanear artículo por artículo.
- **Marcas y variantes:** el mismo producto con distinta marca, capacidad o tamaño son **productos distintos** (por ejemplo, "Vaso marca A 500 ml" y "Vaso marca B 500 ml"). **Marca** y **tamaño/capacidad** son catálogos normalizados (tablas `marcas` y `tamanos`); el producto los elige de una lista, no se escriben a mano.
- **"Tamaño/capacidad" no es "presentación":** tamaño es "16 onz" o "Galón"; presentación es la forma de venta (tira, ciento, paquete, fardo).
- Toda variación de existencias se registra como **movimiento** (compra, venta, devolución, traslado, baja, ajuste), con fecha, usuario y ubicación. Las existencias son consecuencia de los movimientos; nunca editar una cantidad "a mano" sin dejar un movimiento.
- Los movimientos de inventario y dinero se hacen en **transacciones** de base de datos. Confirmar una venta, una baja o un abono dos veces **no** debe duplicar el efecto.
- Los productos con vencimiento llevan **lote**; sus existencias se controlan por lote y ubicación.
- Importes en **decimal exacto**, nunca `float`. Cantidades en enteros de unidad base.

## Campos del producto (en casillas separadas)

Es el formato acordado con el cliente para el Excel y para el formulario de producto:

- Producto, **marca**, tamaño/capacidad/presentación
- Cantidad unitaria y **cantidad por fardo** (indicar arriba cuántas unidades tiene un fardo)
- **Costo** de compra
- Precio unidad, precio por ciento/menudeo y precio mayorista (los tres)
- **Código de barras** de cada presentación
- Fecha de vencimiento (solo si aplica)
- **Existencia actual**, si el cliente ya tiene inventario contado

## Reglas de precios

- Cada **presentación** de un producto maneja **tres niveles de precio**: unidad, menudeo y mayoreo. Ejemplo de Danny: una tira de vasos a Q8; llevando 100 sale a Q7; por caja es aún menor.
- **El vendedor escoge el precio al vender**, porque en el negocio no hay un precio fijo. El sistema debe **mostrar los tres precios como referencia** (los vendedores no siempre los recuerdan), **seleccionar por defecto el precio público** y **registrar cuál precio se eligió** en cada venta.
- El precio elegido queda en el detalle de la venta, y de ahí salen los reportes por tipo de precio.
- Los umbrales por cantidad (por ejemplo, "desde 100 unidades es mayoreo") se mencionaron como referencia. Hasta que se confirme, **no** aplicar el precio de forma automática y forzada.
- **Ajuste de precio (pedido de Danny, 05/12/2026):** en la venta y la cotización el vendedor puede cambiar el precio de una línea, **nunca por debajo del precio mayorista** de esa presentación (se valida en el backend). Hacia arriba no hay límite, y el administrador tiene la misma regla. Cada línea guarda el precio de lista y el cobrado.

## Privacidad por rol (importante)

- Solo el **administrador** ve: costos de compra, precios de proveedores, totales de compras, ganancias y reportes de ganancia/pérdida.
- El **encargado** ve las compras (para registrar el ingreso de mercadería) pero **sin totales ni costos**, también en las respuestas de la API.
- El **vendedor/cajero** solo ve precios de venta, existencias, sus ventas (cada una con su total) y la caja sin totales. **No** debe poder verlos en pantalla, en reportes, ni en las respuestas de la API.
- Aplicar esta regla **en el backend** (no solo ocultando botones en el frontend). Probar con un usuario vendedor que ningún endpoint devuelva costos.
- Cada persona tiene su propio usuario para saber quién atendió cada caja y cada baja. No compartir usuarios.

## Fuera de alcance (no construir sin instrucción expresa)

- **Facturación electrónica (FEL / certificador de la SAT).** Las facturas se hacen a mano por ahora. El NIT del cliente está en trámite. No integrar ningún certificador.
- Control de asistencia del personal.
- Contabilidad completa (libros, impuestos, planillas).
- Tienda en línea, pagos en línea, API de WhatsApp para envíos automáticos, aplicación móvil nativa, modo sin conexión.
- Compra o configuración de equipo (lector de código de barras, impresoras, etiquetas, computadoras). El lector de código de barras USB funciona como teclado: el sistema solo debe aceptar el código escrito en el campo de búsqueda/venta.

Si algo no está en este archivo, **preguntar al desarrollador** en lugar de suponerlo. Cualquier cambio de alcance se cotiza aparte con el cliente.

## Orden de trabajo sugerido

1. Base: copiar/adaptar el sistema de la agrodistribuidora, identidad visual de Plastifiesta, roles y login.
2. Productos con presentaciones y equivalencias, importador de Excel, bodega, ubicaciones y compras (hecho).
3. Ventas con escáner y precios, caja y cierre diario (hecho).
4. Reportes de ventas y ganancias; devoluciones y bajas (hecho 07/12/2026).
5. Cuentas por cobrar con recibos (hecho 07/12/2026).
6. Lotes con alertas de vencimiento (hecho 07/12/2026).
7. Cotizaciones con envío por WhatsApp (hecho 07/12/2026).
8. Pruebas con datos reales del Excel del cliente, respaldo (diario, `deploy/respaldo.sh`) y despliegue.

## Forma de trabajo

- Trabajar **módulo por módulo**: antes de empezar uno, explicar en pocas líneas qué se va a hacer y esperar confirmación del desarrollador. Antes de cambios grandes (esquema de base de datos, dependencias, estructura), también.
- Separar **decisiones visuales** (se pueden proponer) de **decisiones de lógica de negocio** (se confirman con el desarrollador).
- Un módulo está **terminado** cuando: funciona de punta a punta con datos de prueba, respeta los permisos por rol, compila sin errores nuevos y el desarrollador lo revisó.
- Si el desarrollador da una instrucción que contradice este archivo, seguir al desarrollador y sugerir actualizar el archivo.

## Pendientes por confirmar

- Si los precios por cantidad se **sugerirán** automáticamente (umbrales por producto) o solo se muestran como referencia.
- Si hará falta vender por "medio fardo" u otras presentaciones intermedias.
- Cuántas ubicaciones tiene la bodega y su nombre.
- Número aproximado de productos del catálogo (Danny lo preguntó y falta definir).
- **Excel del 02/12/2026** (`Ejemplo Productos (1).xlsx`, una hoja por tipo): trae precio público y por mayor de la presentación pequeña y **un solo precio por fardo**. No cargarlo todavía. Ya quedó corregido: unidades por paquete y total por fardo en bandejas, bolsas y vasos; cantidades como número. Productos sin marca van con la marca **en blanco** (no "X"). Falta que Danny confirme:
  - Si el fardo tiene más de un precio.
  - Bolsas: si en Mega Jumbo y Rollo la columna "por 500" es el precio por mayor de cada paquete o rollo, y si la última columna ("por Mayor") es el precio del fardo.
  - Morraleta (confirmado 03/12/2026): costo Q250 el ciento (Q2.50 c/u). Venta: unidad Q5, media docena Q24 (Q4 c/u), docena Q35 (≈Q2.92 c/u). Presentaciones: unidad, media docena (6), docena (12) y ciento (100, para compra). Existencia: 2 docenas (24 unidades).
  - Columnas de tamaño y de ubicación, precio por ciento de los vasos y si los cubiertos se venden por bulto.
