<script setup>
// Presentaciones del producto (tira, ciento, quinientas, fardo): cuántas unidades trae, código y tres precios.
import { api, avisos } from '../api.js'
import { filaNueva, unidadesDe } from '../presentaciones.js'

const props = defineProps({ registro: { type: Object, required: true } })
const r = props.registro
const u = (k) => unidadesDe(r.filas, k)
const base = () => r.unidadBase?.trim() || 'unidad'
const miles = (n) => Number(n).toLocaleString('es-GT')

/** Para lo que no trae código de fábrica: un EAN-13 interno libre (se imprime en Productos → Etiquetas). */
async function generar(f) {
  try {
    f.codigo = (await api('/productos/codigo-nuevo')).codigo
  } catch (e) {
    avisos.error(e)
  }
}

function quitar(i) {
  const [fuera] = r.filas.splice(i, 1)
  for (const f of r.filas) if (f.de === fuera.k) f.de = 'base'
  if (r.costoDe === fuera.k) r.costoDe = r.filas[0]?.k
  if (r.minimoDe === fuera.k) r.minimoDe = r.filas[0]?.k
}
</script>

<template>
  <h6 class="mt-2 mb-1">Presentaciones</h6>
  <p class="small text-muted mb-2">
    Cada forma en que se vende o se compra. Escriba cuántas trae y de qué: el sistema calcula las {{ base() }}s.
  </p>

  <div v-for="(f, i) in r.filas" :key="f.k" class="presentacion border rounded p-2 mb-2">
    <div class="row">
      <div class="col-12 col-md-3 mb-2">
        <label class="form-label small mb-1">Nombre *</label>
        <input v-model="f.nombre" class="form-control" placeholder="Tira, Ciento, Fardo…" required maxlength="40" />
      </div>
      <div class="col-12 col-md-5 mb-2">
        <label class="form-label small mb-1">Trae</label>
        <div class="input-group">
          <input v-model.number="f.cuantos" type="number" min="1" step="1" class="form-control" required />
          <select v-model="f.de" class="form-control">
            <option value="base">{{ base() }}</option>
            <option v-for="o in r.filas.filter((o) => o.k !== f.k)" :key="o.k" :value="o.k">{{ o.nombre || 'sin nombre' }}</option>
          </select>
        </div>
        <small :class="u(f.k) ? 'text-muted' : 'text-danger'">
          = {{ u(f.k) ? `${miles(u(f.k))} ${base()}` : 'revise (se refiere a sí misma)' }}
        </small>
      </div>
      <div class="col-12 col-md-4 mb-2">
        <label class="form-label small mb-1">Código de barras</label>
        <div class="input-group flex-nowrap">
          <input v-model="f.codigo" class="form-control" maxlength="60" autocomplete="off" placeholder="Escanee o genere" />
          <div v-if="!f.codigo" class="input-group-append">
            <button type="button" class="btn btn-outline-primary" title="Generar un código interno para imprimir en etiqueta" @click="generar(f)">
              <i class="zmdi zmdi-flash mr-1" />Generar
            </button>
          </div>
        </div>
      </div>
      <div class="col-12 small font-weight-bold mb-1">Precios de venta (Q)</div>
      <div v-for="[campo, etiqueta] in [['precioUnidad', 'Unidad'], ['precioMenudeo', 'Menudeo'], ['precioMayoreo', 'Mayoreo']]" :key="campo" class="col-4 col-md-3 mb-2">
        <label class="form-label small mb-1">{{ etiqueta }} *</label>
        <div class="input-group">
          <!-- En celular no cabe el "Q" junto al precio; el título de arriba ya lo dice. -->
          <div class="input-group-prepend d-none d-sm-flex"><span class="input-group-text">Q</span></div>
          <input v-model="f[campo]" type="number" min="0" step="0.01" class="form-control px-2" required />
        </div>
      </div>
      <div class="col-12 col-md-3 mb-2 d-flex align-items-end">
        <button type="button" class="btn btn-outline-danger btn-sm" :disabled="r.filas.length === 1" @click="quitar(i)">
          <i class="zmdi zmdi-delete mr-1" />Quitar
        </button>
      </div>
    </div>
  </div>
  <button type="button" class="btn btn-outline-primary btn-sm" @click="r.filas.push(filaNueva())">
    <i class="zmdi zmdi-plus mr-1" />Agregar presentación
  </button>

  <div class="row mt-3">
    <div class="col-12 col-md-6 mb-2">
      <label class="form-label">Costo de compra</label>
      <div class="input-group">
        <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
        <input v-model="r.costoValor" type="number" min="0" step="0.01" class="form-control" />
        <div class="input-group-append"><span class="input-group-text">por</span></div>
        <select v-model="r.costoDe" class="form-control">
          <option v-for="o in r.filas" :key="o.k" :value="o.k">{{ o.nombre || 'sin nombre' }}</option>
        </select>
      </div>
      <small class="text-muted">Se actualiza solo con cada compra.</small>
    </div>
    <div class="col-12 col-md-6 mb-2">
      <label class="form-label">Avisar cuando queden menos de</label>
      <div class="input-group">
        <input v-model.number="r.minimoCuantos" type="number" min="0" step="any" class="form-control" />
        <select v-model="r.minimoDe" class="form-control">
          <option v-for="o in r.filas" :key="o.k" :value="o.k">{{ o.nombre || 'sin nombre' }}</option>
        </select>
      </div>
      <small class="text-muted">En cada ubicación. 0 = sin aviso.</small>
    </div>
  </div>
</template>

<style scoped>
.presentacion {
  background: var(--pf-fondo);
}
</style>
