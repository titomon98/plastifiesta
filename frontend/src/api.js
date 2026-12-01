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

const AZUL = '#011a51'
export const avisos = {
  ok: (titulo) => Swal.fire({ icon: 'success', title: titulo, timer: 1400, showConfirmButton: false }),
  error: (e) => Swal.fire({ icon: 'error', title: 'No se pudo completar', text: e?.message ?? e, confirmButtonColor: AZUL }),
  confirmar: async (titulo, texto) =>
    (
      await Swal.fire({
        icon: 'question',
        title: titulo,
        text: texto,
        showCancelButton: true,
        confirmButtonText: 'Sí',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: AZUL,
      })
    ).isConfirmed,
  fire: (opciones) => Swal.fire({ confirmButtonColor: AZUL, ...opciones }),
}

/** UUID v4 también fuera de HTTPS (crypto.randomUUID solo existe en contexto seguro). */
export const uuid = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16),
  )
