<script setup>
// Pantalla genérica de mantenimiento: listar, buscar, crear, editar y activar/desactivar.
import { computed, onMounted, reactive, ref } from 'vue'
import { api, avisos, esAdmin } from '../api.js'
import Modal from '../components/Modal.vue'
import Paginacion from '../components/Paginacion.vue'
import { q as quetzales } from '../formato.js'

const props = defineProps({ config: { type: Object, required: true } })
const c = props.config

const puedeEditar = computed(() => esAdmin() || c.vendedorEdita)
const campos = computed(() => c.campos.filter((f) => !f.soloAdmin || esAdmin()))
const columnas = computed(() => c.columnas.filter((f) => !f.soloAdmin || esAdmin()))

const filtro = reactive({ q: '', activo: true, page: 1, limit: 20 })
const lista = ref({ data: [], total: 0 })
const cargando = ref(false)
const opciones = reactive({})
const editando = ref(null) // null = cerrado; {} = nuevo; {id,...} = editar
const guardando = ref(false)

async function cargar() {
  cargando.value = true
  try {
    lista.value = await api(c.endpoint, { query: filtro })
  } catch (e) {
    avisos.error(e)
  } finally {
    cargando.value = false
  }
}

function buscar() {
  filtro.page = 1
  cargar()
}

async function abrir(fila) {
  const f = {}
  for (const campo of campos.value) {
    const v = fila?.[campo.key]
    f[campo.key] = campo.tipo === 'check' ? !!v : (v ?? campo.inicial ?? '')
  }
  if (fila) f.id = fila.id
  f.password = ''
  if (c.extra) Object.assign(f, c.extra.desde(fila))
  editando.value = f
  for (const campo of campos.value.filter((x) => x.opcionesDe)) {
    opciones[campo.key] = await api(campo.opcionesDe).catch(() => [])
  }
}

function cuerpo() {
  const b = {}
  for (const campo of campos.value) {
    let v = editando.value[campo.key]
    if (campo.tipo === 'password' && !v) continue
    if (campo.tipo === 'dinero') v = (v === '' || v == null) && campo.vacioEsNulo ? null : Number(v || 0).toFixed(2)
    if (campo.tipo === 'select' && campo.opcionesDe) v = v === '' ? null : Number(v)
    b[campo.key] = typeof v === 'string' ? v.trim() : v
  }
  if (c.extra) Object.assign(b, c.extra.hacia(editando.value))
  return b
}

async function guardar() {
  guardando.value = true
  try {
    const { id } = editando.value
    await api(id ? `${c.endpoint}/${id}` : c.endpoint, { method: id ? 'PUT' : 'POST', body: cuerpo() })
    editando.value = null
    avisos.ok('Guardado')
    cargar()
  } catch (e) {
    avisos.error(e)
  } finally {
    guardando.value = false
  }
}

async function cambiarActivo(fila) {
  const accion = fila.activo ? 'Desactivar' : 'Activar'
  if (!(await avisos.confirmar(`¿${accion} este registro?`))) return
  try {
    await api(`${c.endpoint}/${fila.id}/activo`, { method: 'PATCH', body: { activo: !fila.activo } })
    cargar()
  } catch (e) {
    avisos.error(e)
  }
}

/** Botón + junto a un select: crea la opción (o elige la que ya existe con ese nombre) y la deja seleccionada. */
async function crearOpcion(f) {
  const { value } = await avisos.fire({
    title: f.nuevo,
    input: 'text',
    inputAttributes: { maxlength: 80, autocomplete: 'off' },
    showCancelButton: true,
    confirmButtonText: 'Crear',
    cancelButtonText: 'Cancelar',
    inputValidator: (v) => (!v.trim() ? 'Escriba el nombre' : undefined),
  })
  const nombre = value?.trim()
  if (!nombre) return
  const igual = opciones[f.key]?.find((o) => o.nombre.toLowerCase() === nombre.toLowerCase())
  try {
    const nueva = igual ?? (await api(f.crearEn, { method: 'POST', body: { nombre } }))
    if (!igual) opciones[f.key] = await api(f.opcionesDe)
    editando.value[f.key] = nueva.id
  } catch (e) {
    avisos.error(e)
  }
}

const mostrar = (col, fila) => {
  const v = col.valor(fila)
  return col.formato === 'q' && v != null ? quetzales(v) : (v ?? '')
}

onMounted(cargar)
</script>

<template>
  <div class="card">
    <div class="body">
      <p v-if="c.ayuda" class="text-muted small">{{ c.ayuda }}</p>
      <form class="row g-2 align-items-center mb-3" @submit.prevent="buscar">
        <div class="col-12 col-md-6">
          <div class="input-group">
            <input v-model="filtro.q" class="form-control" placeholder="Buscar..." />
            <div class="input-group-append"><button class="btn btn-outline-primary"><i class="zmdi zmdi-search" /></button></div>
          </div>
        </div>
        <div class="col-auto">
          <select v-model="filtro.activo" class="form-control" @change="buscar">
            <option :value="true">Activos</option>
            <option :value="false">Inactivos</option>
          </select>
        </div>
        <div v-if="puedeEditar" class="col-auto ml-md-auto">
          <button type="button" class="btn btn-primary" @click="abrir(null)"><i class="zmdi zmdi-plus mr-1" />Nuevo</button>
        </div>
      </form>

      <div class="table-responsive">
        <table v-tarjetas class="table table-hover c_table theme-color align-middle">
          <thead>
            <tr>
              <th v-for="col in columnas" :key="col.label">{{ col.label }}</th>
              <th v-if="puedeEditar" class="text-right">Opciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in lista.data" :key="fila.id">
              <td v-for="col in columnas" :key="col.label" :class="[col.clase, { 'text-right': col.formato === 'q' }]">{{ mostrar(col, fila) }}</td>
              <td v-if="puedeEditar" class="text-right text-nowrap">
                <button class="btn btn-sm btn-warning mr-1" title="Editar" @click="abrir(fila)"><i class="zmdi zmdi-edit" /></button>
                <button
                  v-if="esAdmin()"
                  class="btn btn-sm"
                  :class="fila.activo ? 'btn-outline-danger' : 'btn-outline-success'"
                  :title="fila.activo ? 'Desactivar' : 'Activar'"
                  @click="cambiarActivo(fila)"
                >
                  <i class="zmdi" :class="fila.activo ? 'zmdi-delete' : 'zmdi-check'" />
                </button>
              </td>
            </tr>
            <tr v-if="!cargando && !lista.data.length">
              <td :colspan="columnas.length + 1" class="text-center text-muted py-4">Sin registros</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Paginacion :total="lista.total" :page="filtro.page" :limit="filtro.limit" @cambiar="(p) => ((filtro.page = p), cargar())" />
    </div>
  </div>

  <Modal v-if="editando" :titulo="(editando.id ? 'Editar ' : 'Nuevo · ') + c.titulo" :tamano="c.grande ? 'modal-lg' : ''" @cerrar="editando = null">
    <form id="form-catalogo" class="row g-3" @submit.prevent="guardar">
      <div v-for="f in campos" :key="f.key" :class="`col-12 col-md-${f.ancho ?? 12}`">
        <div v-if="f.tipo === 'check'" class="form-check">
          <input :id="f.key" v-model="editando[f.key]" type="checkbox" class="form-check-input" />
          <label :for="f.key" class="form-check-label">{{ f.label }}</label>
        </div>
        <template v-else>
          <label :for="f.key" class="form-label">{{ f.label }}<span v-if="f.requerido" class="text-danger"> *</span></label>
          <div v-if="f.tipo === 'select'" :class="{ 'input-group flex-nowrap': f.crearEn && esAdmin() }">
            <select :id="f.key" v-model="editando[f.key]" class="form-control" :required="f.requerido">
              <option v-if="!f.requerido" value="">— Ninguna —</option>
              <option v-for="o in f.opciones ?? opciones[f.key] ?? []" :key="o.id" :value="o.id">{{ o.nombre }}</option>
            </select>
            <div v-if="f.crearEn && esAdmin()" class="input-group-append">
              <button type="button" class="btn btn-outline-primary" :title="f.nuevo" :aria-label="f.nuevo" @click="crearOpcion(f)"><i class="zmdi zmdi-plus" /></button>
            </div>
          </div>
          <textarea v-else-if="f.tipo === 'area'" :id="f.key" v-model="editando[f.key]" class="form-control" rows="2" />
          <div v-else-if="f.tipo === 'dinero'" class="input-group">
            <div class="input-group-prepend"><span class="input-group-text">Q</span></div>
            <input :id="f.key" v-model="editando[f.key]" type="number" min="0" step="0.01" class="form-control" :required="f.requerido" />
          </div>
          <input
            v-else
            :id="f.key"
            v-model="editando[f.key]"
            :type="f.tipo === 'password' ? 'password' : 'text'"
            :autocomplete="f.tipo === 'password' ? 'new-password' : 'off'"
            :minlength="f.tipo === 'password' ? 6 : undefined"
            :required="f.requerido || (f.tipo === 'password' && !editando.id)"
            class="form-control"
          />
        </template>
      </div>
      <div v-if="c.extra" class="col-12"><component :is="c.extra.componente" :registro="editando" /></div>
    </form>
    <template #pie>
      <button class="btn btn-danger" @click="editando = null">Cancelar</button>
      <button class="btn btn-success" form="form-catalogo" :disabled="guardando">Guardar</button>
    </template>
  </Modal>
</template>
