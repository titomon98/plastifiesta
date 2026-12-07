import { reactive } from 'vue'
import Swal from 'sweetalert2'

const BASE = import.meta.env.VITE_API_URL ?? '/api'

function leer() {
  try {
    return JSON.parse(localStorage.getItem('sesion')) ?? {}
  } catch {
    return {}
  }
}

/** Sesión actual: { token, usuario: { id, nombre, usuario, rol } } */
export const sesion = reactive({ token: null, usuario: null, ...leer() })
export const esAdmin = () => sesion.usuario?.rol === 'admin'
/** Administrador o encargado: ingreso de mercadería (el encargado sin costos). */
export const esEncargado = () => ['admin', 'encargado'].includes(sesion.usuario?.rol)

export function guardarSesion(s) {
  Object.assign(sesion, s)
  try {
    localStorage.setItem('sesion', JSON.stringify(s))
  } catch {
    /* almacenamiento bloqueado: la sesión dura mientras la pestaña esté abierta */
  }
}

export function cerrarSesion() {
  Object.assign(sesion, { token: null, usuario: null })
  try {
    localStorage.removeItem('sesion')
  } catch {
    /* nada */
  }
  location.assign('/login')
}

/** api('/productos', { query: { q } }) · api('/ventas', { method: 'POST', body }) */
export async function api(ruta, { method = 'GET', body, query } = {}) {
  const url = new URL(BASE + ruta, location.origin)
  for (const [k, v] of Object.entries(query ?? {})) if (v !== '' && v != null) url.searchParams.set(k, v)
  const r = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(sesion.token && { Authorization: `Bearer ${sesion.token}` }),
    },
    body: body && JSON.stringify(body),
  })
  if (r.status === 401 && sesion.token) {
    cerrarSesion()
    throw new Error('La sesión venció')
  }
  const datos = await r.json().catch(() => null)
  if (!r.ok) {
    const m = datos?.message
    throw new Error(Array.isArray(m) ? m.join('\n') : (m ?? 'No hay conexión con el servidor'))
  }
  return datos
}

// Colores de la paleta de Plastifiesta para los avisos (SweetAlert trae los suyos).
const ICONO = { success: '#258653', error: '#d94343', warning: '#fdbc28', question: '#011a51', info: '#011a51' }
const fire = (o) =>
  Swal.fire({ confirmButtonColor: '#011a51', cancelButtonColor: '#d94343', iconColor: ICONO[o.icon], ...o })

export const avisos = {
  ok: (titulo) => fire({ icon: 'success', title: titulo, timer: 1400, showConfirmButton: false }),
  error: (e) => fire({ icon: 'error', title: 'No se pudo completar', text: e?.message ?? e }),
  confirmar: async (titulo, texto) =>
    (await fire({ icon: 'question', title: titulo, text: texto, showCancelButton: true, confirmButtonText: 'Sí', cancelButtonText: 'Cancelar', confirmButtonColor: '#258653' }))
      .isConfirmed,
  fire,
}

/** UUID v4 también fuera de HTTPS (crypto.randomUUID solo existe en contexto seguro). */
export const uuid = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16),
  )
