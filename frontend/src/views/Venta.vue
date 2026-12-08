<script setup>
// Pantalla de mostrador: escanear, elegir precio (unidad por defecto, ajustable hasta el mayorista), cobrar y calcular vuelto.
// Con cotizar: el mismo carrito guarda una cotización (no toca inventario). Con ?cotizacion=ID: carga esa cotización para cobrarla.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, avisos, uuid } from '../api.js'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import { centavos, deCentavos, hoy, nombrePresentacion, nombreProducto, q, TIPOS_PRECIO } from '../formato.js'

const props = defineProps({ cotizar: Boolean })
const route = useRoute()
const router = useRouter()
const DIAS_VIGENCIA = 15
const enDias = (n) => {
  const d = new Date(`${hoy()}T12:00:00`)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}
const validaHasta = ref(enDias(DIAS_VIGENCIA))
const nombreCliente = ref('')
const telefono = ref('')
const observaciones = ref('')
const cotizacionId = ref(null) // cotización que se está cobrando
const DIAS_CREDITO = 15
const tipoPago = ref('contado')
const fechaPago = ref(enDias(DIAS_CREDITO))
const cuenta = ref(null) // crédito del cliente elegido: lo que debe y su límite
const caja = ref(undefined) // caja abierta del negocio (null = cerrada: no se puede cobrar)
const metodoPago = ref('efectivo')
const referenciaPago = ref('')

const ubicaciones = ref([])
const clientes = ref([])
const ubicacionId = ref(null)
try {
  ubicacionId.value = Number(localStorage.getItem('ubicacionVenta')) || null
} catch {
  /* sin almacenamiento */
}
const clienteId = ref('')
const nit = ref('CF')
const lineas = ref([])
const efectivo = ref('')
const clave = ref(uuid()) // misma clave mientras no se confirme: un doble clic no duplica la venta
const enviando = ref(false)
const buscador = ref(null)

onMounted(async () => {
  try {
    ;[ubicaciones.value, clientes.value, caja.value] = await Promise.all([
      api('/ubicaciones/select'),
      api('/clientes/select'),
      props.cotizar ? null : api('/caja/actual'),
    ])
    if (!ubicaciones.value.some((u) => u.id === ubicacionId.value)) ubicacionId.value = ubicaciones.value[0]?.id ?? null
    if (!props.cotizar && route.query.cotizacion) await cargarCotizacion(Number(route.query.cotizacion))
  } catch (e) {
    avisos.error(e)
  }
  buscador.value?.enfocar()
})

/** Vigente: se respetan los precios cotizados. Vencida: precios actuales. El inventario se descuenta solo al cobrar. */
async function cargarCotizacion(id) {
  const c = await api(`/cotizaciones/${id}`)
  if (c.estado !== 'pendiente') return avisos.error(`La cotización #${id} está ${c.estado}`)
  const vigente = c.validaHasta >= hoy()
  const presentaciones = await api('/productos/buscar', { query: { ids: c.detalles.map((d) => d.presentacionId).join(','), ubicacionId: ubicacionId.value } })
  lineas.value = c.detalles
    .map((d) => {
      const p = presentaciones.find((x) => x.id === d.presentacionId)
      if (!p) return null
      const precio = vigente ? d.precioUnitario : p[TIPOS_PRECIO.find((t) => t.tipo === d.tipoPrecio).campo]
      return { presentacion: p, cantidad: d.cantidad, tipoPrecio: d.tipoPrecio, precio }
    })
    .filter(Boolean)
  clienteId.value = c.clienteId ?? ''
  cotizacionId.value = c.id
  if (lineas.value.length < c.detalles.length) avisos.error('Algunos productos de la cotización ya no están activos')
  else if (!vigente) avisos.fire({ icon: 'info', title: 'Cotización vencida', text: 'Se cargaron los precios actuales.' })
}

watch(ubicacionId, (v) => {
  try {
    localStorage.setItem('ubicacionVenta', v)
  } catch {
    /* sin almacenamiento */
  }
  if (lineas.value.length) avisos.fire({ icon: 'info', title: 'Cambió la ubicación', text: 'Revise las existencias del carrito.' })
})
watch(clienteId, (id) => {
  const c = clientes.value.find((x) => x.id === id)
  nit.value = c?.nit ?? 'CF'
  if (c?.telefono) telefono.value = c.telefono
  cargarCuenta()
})
watch(tipoPago, cargarCuenta)

async function cargarCuenta() {
  cuenta.value = null
  if (tipoPago.value !== 'credito' || !clienteId.value) return
  const id = clienteId.value
  const r = await api(`/creditos/clientes/${id}`).catch(() => null)
  if (r && id === clienteId.value) cuenta.value = { debe: r.debe, limite: r.cliente.limiteCredito }
}
const credito = computed(() => tipoPago.value === 'credito')
/** null = sin límite. */
const disponible = computed(() => (cuenta.value?.limite == null ? null : centavos(cuenta.value.limite) - centavos(cuenta.value.debe)))

function agregar(p) {
  // p es una presentación (Tira, Fardo…) con su producto: escanear la misma suma una más.
  const existente = lineas.value.find((l) => l.presentacion.id === p.id)
  if (existente) existente.cantidad++
  else lineas.value.push({ presentacion: p, cantidad: 1, tipoPrecio: 'unidad', precio: p.precioUnidad })
}

const lista = (l) => l.presentacion[TIPOS_PRECIO.find((t) => t.tipo === l.tipoPrecio).campo]
function elegirPrecio(l, t) {
  l.tipoPrecio = t.tipo
  l.precio = l.presentacion[t.campo]
}
/** El vendedor puede ajustar el precio, pero no por debajo del mayorista (el backend lo vuelve a validar). */
const ajustado = (l) => centavos(l.precio) !== centavos(lista(l))
const muyBajo = (l) => ajustado(l) && !(centavos(l.precio) >= centavos(l.presentacion.precioMayoreo))
/** Varias presentaciones del mismo producto salen de la misma existencia (unidad base). */
const unidadesEnCarrito = (productoId) =>
  lineas.value.filter((l) => l.presentacion.productoId === productoId).reduce((a, l) => a + l.presentacion.unidades * (l.cantidad || 0), 0)
const alcanza = (l) => unidadesEnCarrito(l.presentacion.productoId) <= l.presentacion.existencia
const subtotal = (l) => centavos(l.precio) * (l.cantidad || 0)
const total = computed(() => lineas.value.reduce((a, l) => a + subtotal(l), 0))
const vuelto = computed(() => centavos(efectivo.value) - total.value)

async function guardarCotizacion() {
  if (!lineas.value.length) return
  if (lineas.value.some((l) => !(l.cantidad >= 1))) return avisos.error('Revise las cantidades')
  if (lineas.value.some(muyBajo)) return avisos.error('Hay precios por debajo del precio mayorista')
  enviando.value = true
  try {
    const c = await api('/cotizaciones', {
      method: 'POST',
      body: {
        clave: clave.value,
        clienteId: clienteId.value || undefined,
        nombreCliente: clienteId.value ? undefined : nombreCliente.value || undefined,
        telefono: telefono.value || undefined,
        validaHasta: validaHasta.value,
        observaciones: observaciones.value || undefined,
        detalles: detalles(),
      },
    })
    router.push({ path: '/cotizaciones', query: { ver: c.id } })
  } catch (e) {
    avisos.error(e)
    enviando.value = false
  }
}

const detalles = () =>
  lineas.value.map((l) => ({
    presentacionId: l.presentacion.id,
    cantidad: l.cantidad,
    tipoPrecio: l.tipoPrecio,
    precioUnitario: ajustado(l) ? Number(l.precio) : undefined,
  }))

async function cobrar() {
  if (props.cotizar) return guardarCotizacion()
  if (!lineas.value.length) return
  if (lineas.value.some((l) => !(l.cantidad >= 1))) return avisos.error('Revise las cantidades')
  if (lineas.value.some(muyBajo)) return avisos.error('Hay precios por debajo del precio mayorista')
  if (credito.value && !clienteId.value) return avisos.error('Para vender al crédito elija un cliente registrado')
  if (credito.value && disponible.value != null && total.value > disponible.value) return avisos.error('La venta pasa del límite de crédito del cliente')
  if (!credito.value && metodoPago.value === 'efectivo' && efectivo.value !== '' && vuelto.value < 0) return avisos.error('El efectivo recibido no cubre el total')
  enviando.value = true
  try {
    const venta = await api('/ventas', {
      method: 'POST',
      body: {
        clave: clave.value,
        ubicacionId: ubicacionId.value,
        clienteId: clienteId.value || undefined,
        nit: nit.value || 'CF',
        cotizacionId: cotizacionId.value ?? undefined,
        tipoPago: tipoPago.value,
        fechaPago: credito.value ? fechaPago.value : undefined,
        metodoPago: credito.value ? undefined : metodoPago.value,
        referenciaPago: !credito.value && metodoPago.value === 'transferencia' ? referenciaPago.value || undefined : undefined,
        detalles: detalles(),
      },
    })
    const pie = credito.value
      ? `<br>Al crédito: paga el <b>${fechaPago.value.split('-').reverse().join('/')}</b>`
      : metodoPago.value === 'transferencia' ? '<br>Pagó por transferencia'
      : efectivo.value !== '' ? `<br>Vuelto <b class="fs-3">${q(deCentavos(vuelto.value))}</b>` : ''
    const r = await avisos.fire({
      icon: 'success',
      title: `Venta #${venta.id} registrada`,
      html: `Total <b>${q(venta.total)}</b>` + pie,
      showCancelButton: true,
      confirmButtonText: '<i class="zmdi zmdi-print"></i> Imprimir comprobante',
      cancelButtonText: 'Siguiente venta',
      cancelButtonColor: '#171a21', // no es cancelar: sigue a la próxima venta
    })
    if (r.isConfirmed) window.open(`/comprobante/${venta.id}`, '_blank')
    lineas.value = []
    efectivo.value = ''
    clienteId.value = ''
    tipoPago.value = 'contado'
    metodoPago.value = 'efectivo'
    referenciaPago.value = ''
    fechaPago.value = enDias(DIAS_CREDITO)
    clave.value = uuid()
    if (cotizacionId.value) {
      cotizacionId.value = null
      router.replace('/venta')
    }
  } catch (e) {
    avisos.error(e)
  } finally {
    enviando.value = false
    buscador.value?.enfocar()
  }
}
</script>

<template>
  <div class="row g-3 pos">
    <div class="col-12 col-xl-8">
      <div class="card mb-3">
        <div class="body">
          <div class="row g-2 mb-3">
            <div class="col-12 col-md-4">
              <label class="form-label small mb-1">Ubicación</label>
              <select v-model="ubicacionId" class="form-control">
                <option v-for="u in ubicaciones" :key="u.id" :value="u.id">{{ u.nombre }}</option>
              </select>
            </div>
            <div class="col-8 col-md-5">
              <label class="form-label small mb-1">Cliente</label>
              <select v-model="clienteId" class="form-control">
                <option value="">Consumidor final</option>
                <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nombre }}</option>
              </select>
            </div>
            <div v-if="!cotizar" class="col-4 col-md-3">
              <label class="form-label small mb-1">NIT</label>
              <input v-model.trim="nit" class="form-control" />
            </div>
          </div>
          <BuscadorProducto ref="buscador" grande :ubicacion-id="ubicacionId" @elegir="agregar" />
        </div>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table v-tarjetas class="table align-middle mb-0">
            <thead>
              <tr><th>Producto</th><th>Precio</th><th style="width: 150px">Cantidad</th><th class="text-right">Subtotal</th><th /></tr>
            </thead>
            <tbody>
              <tr v-for="(l, i) in lineas" :key="l.presentacion.id">
                <td>
                  {{ nombreProducto(l.presentacion.producto) }} · <b>{{ nombrePresentacion(l.presentacion) }}</b>
                  <small class="d-block" :class="alcanza(l) ? 'text-muted' : 'text-danger font-weight-bold'">
                    {{ Math.floor(l.presentacion.existencia / l.presentacion.unidades).toLocaleString('es-GT') }} disponibles
                  </small>
                </td>
                <td>
                  <!-- El vendedor escoge el precio; se muestran los tres como referencia. -->
                  <div class="btn-group btn-group-sm flex-wrap">
                    <button
                      v-for="t in TIPOS_PRECIO"
                      :key="t.tipo"
                      type="button"
                      class="btn"
                      :class="l.tipoPrecio === t.tipo ? 'btn-primary' : 'btn-outline-primary'"
                      @click="elegirPrecio(l, t)"
                    >
                      {{ t.etiqueta }}<br /><b>{{ q(l.presentacion[t.campo]) }}</b>
                    </button>
                  </div>
                  <div class="input-group input-group-sm mt-1 precio-ajuste">
                    <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
                    <input
                      v-model="l.precio"
                      type="number"
                      :min="l.presentacion.precioMayoreo"
                      step="0.01"
                      class="form-control"
                      :class="{ 'is-invalid': muyBajo(l), 'border-warning': ajustado(l) && !muyBajo(l) }"
                      :aria-label="`Precio de ${nombrePresentacion(l.presentacion)}`"
                    />
                  </div>
                  <small v-if="muyBajo(l)" class="d-block text-danger font-weight-bold">Mínimo {{ q(l.presentacion.precioMayoreo) }}</small>
                  <small v-else-if="ajustado(l)" class="d-block text-muted">Ajustado (lista {{ q(lista(l)) }})</small>
                </td>
                <td>
                  <div class="input-group">
                    <div class="input-group-prepend"><button class="btn btn-outline-secondary" :disabled="l.cantidad <= 1" @click="l.cantidad--"><i class="zmdi zmdi-minus" /></button></div>
                    <input v-model.number="l.cantidad" type="number" min="1" class="form-control text-center px-1" />
                    <div class="input-group-append"><button class="btn btn-outline-secondary" @click="l.cantidad++"><i class="zmdi zmdi-plus" /></button></div>
                  </div>
                </td>
                <td class="text-right font-weight-bold">{{ q(deCentavos(subtotal(l))) }}</td>
                <td><button class="btn btn-outline-danger" title="Quitar" @click="lineas.splice(i, 1)"><i class="zmdi zmdi-close" /></button></td>
              </tr>
              <tr v-if="!lineas.length">
                <td colspan="5" class="text-center text-muted py-5"><i class="zmdi zmdi-scanner fs-1 d-block" />Escanee un producto para empezar</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="col-12 col-xl-4">
      <div class="card position-sticky" style="top: 80px">
        <div class="body">
          <div v-if="cotizacionId" class="alert alert-info py-2 small">
            Cobrando la cotización <b>#{{ cotizacionId }}</b>. La mercadería se descuenta al cobrar.
          </div>
          <div class="text-muted">Total</div>
          <div class="total mb-3">{{ q(deCentavos(total)) }}</div>
          <template v-if="cotizar">
            <div v-if="!clienteId" class="mb-2">
              <label class="form-label small mb-1" for="nombre-cliente">Nombre del cliente</label>
              <input id="nombre-cliente" v-model.trim="nombreCliente" class="form-control" maxlength="120" />
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small mb-1" for="telefono">Teléfono (WhatsApp)</label>
                <input id="telefono" v-model.trim="telefono" type="tel" class="form-control" maxlength="20" />
              </div>
              <div class="col-6">
                <label class="form-label small mb-1" for="valida-hasta">Válida hasta</label>
                <input id="valida-hasta" v-model="validaHasta" type="date" :min="hoy()" class="form-control" required />
              </div>
            </div>
            <label class="form-label small mb-1" for="observaciones">Observaciones</label>
            <input id="observaciones" v-model.trim="observaciones" class="form-control mb-3" maxlength="255" />
            <button class="btn btn-success btn-lg w-100 fs-4 font-weight-bold" :disabled="!lineas.length || enviando || !validaHasta || lineas.some(muyBajo)" @click="guardarCotizacion">
              <span v-if="enviando" class="spinner-border mr-2" /><i v-else class="zmdi zmdi-file-text mr-2" />Guardar cotización
            </button>
          </template>
          <div v-else-if="caja === null" class="alert alert-warning">
            La caja está cerrada. <RouterLink to="/caja" class="font-weight-bold">Abra la caja</RouterLink> para poder cobrar.
          </div>
          <template v-else>
          <div class="btn-group w-100 mb-3" role="group" aria-label="Forma de pago">
            <button type="button" class="btn" :class="!credito ? 'btn-primary' : 'btn-outline-primary'" @click="tipoPago = 'contado'">Contado</button>
            <button type="button" class="btn" :class="credito ? 'btn-primary' : 'btn-outline-primary'" @click="tipoPago = 'credito'">Crédito</button>
          </div>
          <template v-if="credito">
            <div v-if="!clienteId" class="alert alert-warning py-2 small">Elija un cliente registrado para venderle al crédito.</div>
            <div v-else-if="cuenta" class="small mb-2">
              Debe <b>{{ q(cuenta.debe) }}</b>
              <template v-if="disponible != null">
                · Límite {{ q(cuenta.limite) }} ·
                <b :class="total > disponible ? 'text-danger' : 'text-success'">Disponible {{ q(deCentavos(Math.max(disponible, 0))) }}</b>
              </template>
              <template v-else> · Sin límite</template>
            </div>
            <label class="form-label" for="fecha-pago">Fecha acordada de pago</label>
            <input id="fecha-pago" v-model="fechaPago" type="date" :min="hoy()" class="form-control mb-3" required />
            <button class="btn btn-warning btn-lg w-100 fs-4 font-weight-bold" :disabled="!lineas.length || enviando || !ubicacionId || !clienteId || !fechaPago || lineas.some(muyBajo)" @click="cobrar">
              <span v-if="enviando" class="spinner-border mr-2" /><i v-else class="zmdi zmdi-assignment mr-2" />Vender al crédito
            </button>
          </template>
          <template v-else>
          <div class="btn-group btn-group-sm w-100 mb-2" role="group" aria-label="Cómo paga">
            <button type="button" class="btn" :class="metodoPago === 'efectivo' ? 'btn-success' : 'btn-outline-success'" @click="metodoPago = 'efectivo'">Efectivo</button>
            <button type="button" class="btn" :class="metodoPago === 'transferencia' ? 'btn-success' : 'btn-outline-success'" @click="metodoPago = 'transferencia'">Transferencia</button>
          </div>
          <template v-if="metodoPago === 'transferencia'">
            <label class="form-label" for="referencia-pago">No. de transferencia o boleta</label>
            <input id="referencia-pago" v-model.trim="referenciaPago" class="form-control mb-3" maxlength="60" />
          </template>
          <template v-else>
          <label class="form-label" for="efectivo">Efectivo recibido</label>
          <div class="input-group input-group-lg mb-2">
            <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
            <input id="efectivo" v-model="efectivo" type="number" min="0" step="0.01" class="form-control" @keydown.enter="cobrar" />
          </div>
          <div v-if="efectivo !== ''" class="fs-4 mb-3" :class="vuelto < 0 ? 'text-danger' : 'text-success'">
            {{ vuelto < 0 ? 'Falta' : 'Vuelto' }}: <b>{{ q(deCentavos(Math.abs(vuelto))) }}</b>
          </div>
          </template>
          <button class="btn btn-success btn-lg w-100 fs-4 font-weight-bold" :disabled="!lineas.length || enviando || !ubicacionId || lineas.some(muyBajo)" @click="cobrar">
            <span v-if="enviando" class="spinner-border mr-2" /><i v-else class="zmdi zmdi-money mr-2" />Cobrar
          </button>
          </template>
          </template>
          <button v-if="lineas.length" class="btn btn-link text-danger w-100 mt-2" @click="lineas = []">Vaciar carrito</button>
        </div>
      </div>
    </div>
  </div>
</template>
