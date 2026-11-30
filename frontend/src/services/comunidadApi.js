import { useCallback, useEffect, useState } from 'react'

function tokenActual() {
  try { return localStorage.getItem('token') || '' } catch { return '' }
}

export function urlComunidad(ruta) {
  const origen = String(import.meta.env.VITE_API_URL || 'http://localhost:7173').trim().replace(/\/+$/, '')
  return (origen.endsWith('/api') ? origen : origen + '/api') + ruta
}

export async function solicitarComunidad(ruta, { method = 'GET', body, signal, token = tokenActual() } = {}) {
  const controlador = new AbortController()
  let agotado = false
  const cancelar = () => controlador.abort()
  if (signal?.aborted) cancelar()
  else signal?.addEventListener('abort', cancelar, { once: true })
  const reloj = setTimeout(() => { agotado = true; cancelar() }, 20000)
  try {
    const respuesta = await fetch(urlComunidad(ruta), {
      method, signal: controlador.signal, cache: 'no-store',
      headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    const datos = await respuesta.json().catch(() => null)
    if (!respuesta.ok) {
      const validaciones = datos?.errors ? Object.values(datos.errors).flat().join(' ') : ''
      const mensaje = respuesta.status === 401 ? 'Tu sesión no es válida. Inicia sesión nuevamente.'
        : respuesta.status === 403 ? (datos?.detail || datos?.title || 'No tienes permiso para esta acción.')
        : validaciones || datos?.detail || datos?.title || `No se pudo completar la solicitud (${respuesta.status}).`
      throw Object.assign(new Error(mensaje), { codigo: respuesta.status })
    }
    if (!datos || typeof datos !== 'object') throw new Error('La API devolvió una respuesta incompleta.')
    if (method === 'GET' && /^\/(?:preguntas|emprendedor\/preguntas|resenas)(?:\?|$)/.test(ruta)) validarPaginaComunidad(datos)
    return datos
  } catch (error) {
    if (signal?.aborted) throw error
    if (agotado) throw new Error('La solicitud está tardando demasiado. Intenta nuevamente.')
    if (error instanceof TypeError) throw new Error('No pudimos conectar con el servidor. Comprueba que el backend esté iniciado.')
    throw error
  } finally {
    clearTimeout(reloj)
    signal?.removeEventListener('abort', cancelar)
  }
}

export function useConsultaComunidad(ruta) {
  const [intento, setIntento] = useState(0)
  const token = tokenActual()
  const clave = `${ruta}|${intento}|${token}`
  const [estado, setEstado] = useState({ clave: '', datos: null, error: '' })
  useEffect(() => {
    const controlador = new AbortController()
    solicitarComunidad(ruta, { signal: controlador.signal, token }).then(datos => {
      if (!controlador.signal.aborted) setEstado({ clave, datos, error: '' })
    }).catch(error => {
      if (!controlador.signal.aborted) setEstado({ clave, datos: null, error: error.message })
    })
    return () => controlador.abort()
  }, [ruta, clave, token])
  const recargar = useCallback(() => setIntento(n => n + 1), [])
  return { datos: estado.clave === clave ? estado.datos : null,
    error: estado.clave === clave ? estado.error : '', cargando: estado.clave !== clave, recargar }
}

export function validarPaginaComunidad(datos) {
  if (!datos || !Array.isArray(datos.items) || !Number.isSafeInteger(datos.total)
    || datos.total < 0 || !Number.isInteger(datos.pagina) || datos.pagina < 1
    || !Number.isInteger(datos.totalPaginas) || datos.totalPaginas < 0) {
    throw new Error('La respuesta de la API no tiene el formato esperado.')
  }
  return datos
}

export function rutaPublicacion(tipo, id) {
  return (tipo === 'servicio' ? '/catalogo/servicios/' : '/catalogo/') + encodeURIComponent(id)
}

export function mismoRun(a, b) {
  const normal = s => String(s || '').replace(/\./g, '').trim().toUpperCase()
  return Boolean(a && b && normal(a) === normal(b))
}
