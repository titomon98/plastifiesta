<script setup>
// Pantalla de mostrador: escanear, elegir precio (unidad por defecto, ajustable hasta el mayorista), cobrar y calcular vuelto.
import { computed, onMounted, ref, watch } from 'vue'
import { api, avisos, uuid } from '../api.js'
import BuscadorProducto from '../components/BuscadorProducto.vue'
import { centavos, deCentavos, nombrePresentacion, nombreProducto, q, TIPOS_PRECIO } from '../formato.js'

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
    ;[ubicaciones.value, clientes.value] = await Promise.all([api('/ubicaciones/select'), api('/clientes/select')])
    if (!ubicaciones.value.some((u) => u.id === ubicacionId.value)) ubicacionId.value = ubicaciones.value[0]?.id ?? null
  } catch (e) {
    avisos.error(e)
  }
  buscador.value?.enfocar()
})

watch(ubicacionId, (v) => {
  try {
    localStorage.setItem('ubicacionVenta', v)
  } catch {
    /* sin almacenamiento */
  }
  if (lineas.value.length) avisos.fire({ icon: 'info', title: 'Cambió la ubicación', text: 'Revise las existencias del carrito.' })
})
watch(clienteId, (id) => (nit.value = clientes.value.find((c) => c.id === id)?.nit ?? 'CF'))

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

async function cobrar() {
  if (!lineas.value.length) return
  if (lineas.value.some((l) => !(l.cantidad >= 1))) return avisos.error('Revise las cantidades')
  if (lineas.value.some(muyBajo)) return avisos.error('Hay precios por debajo del precio mayorista')
  if (efectivo.value !== '' && vuelto.value < 0) return avisos.error('El efectivo recibido no cubre el total')
  enviando.value = true
  try {
    const venta = await api('/ventas', {
      method: 'POST',
      body: {
        clave: clave.value,
        ubicacionId: ubicacionId.value,
        clienteId: clienteId.value || undefined,
        nit: nit.value || 'CF',
        detalles: lineas.value.map((l) => ({
          presentacionId: l.presentacion.id,
          cantidad: l.cantidad,
          tipoPrecio: l.tipoPrecio,
          precioUnitario: ajustado(l) ? Number(l.precio) : undefined,
        })),
      },
    })
    const r = await avisos.fire({
      icon: 'success',
      title: `Venta #${venta.id} registrada`,
      html: `Total <b>${q(venta.total)}</b>` + (efectivo.value !== '' ? `<br>Vuelto <b class="fs-3">${q(deCentavos(vuelto.value))}</b>` : ''),
      showCancelButton: true,
      confirmButtonText: '<i class="zmdi zmdi-print"></i> Imprimir comprobante',
      cancelButtonText: 'Siguiente venta',
      cancelButtonColor: '#171a21', // no es cancelar: sigue a la próxima venta
    })
    if (r.isConfirmed) window.open(`/comprobante/${venta.id}`, '_blank')
    lineas.value = []
    efectivo.value = ''
    clienteId.value = ''
    clave.value = uuid()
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
            <div class="col-4 col-md-3">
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
          <div class="text-muted">Total</div>
          <div class="total mb-3">{{ q(deCentavos(total)) }}</div>
          <label class="form-label" for="efectivo">Efectivo recibido</label>
          <div class="input-group input-group-lg mb-2">
            <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
            <input id="efectivo" v-model="efectivo" type="number" min="0" step="0.01" class="form-control" @keydown.enter="cobrar" />
          </div>
          <div v-if="efectivo !== ''" class="fs-4 mb-3" :class="vuelto < 0 ? 'text-danger' : 'text-success'">
            {{ vuelto < 0 ? 'Falta' : 'Vuelto' }}: <b>{{ q(deCentavos(Math.abs(vuelto))) }}</b>
          </div>
          <button class="btn btn-success btn-lg w-100 fs-4 font-weight-bold" :disabled="!lineas.length || enviando || !ubicacionId || lineas.some(muyBajo)" @click="cobrar">
            <span v-if="enviando" class="spinner-border mr-2" /><i v-else class="zmdi zmdi-money mr-2" />Cobrar
          </button>
          <button v-if="lineas.length" class="btn btn-link text-danger w-100 mt-2" @click="lineas = []">Vaciar carrito</button>
        </div>
      </div>
    </div>
  </div>
</template>
