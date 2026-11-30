import { normalizarServicioApi, urlServicios } from './serviciosPublicos.js'

export function leerIdServicio(valor) {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return null
  const id = Number(valor)
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? String(id) : null
}

const fechaValida = (valor) => typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)

function fallo(mensaje, estado = 0) {
  const error = new Error(mensaje)
  error.estado = estado
  return error
}

export async function consultarDetalleServicio(valor, { signal } = {}) {
  const id = leerIdServicio(valor)
  if (!id) throw fallo('El identificador del servicio no es válido.', 400)
  const controlador = new AbortController()
  const cancelar = () => controlador.abort()
  if (signal?.aborted) cancelar()
  else signal?.addEventListener('abort', cancelar, { once: true })
  const limite = setTimeout(cancelar, 20000)
  try {
    const respuesta = await fetch(urlServicios() + '/' + encodeURIComponent(id), {
      headers: { Accept: 'application/json' }, signal: controlador.signal,
    })
    if (!respuesta.ok) {
      throw fallo(respuesta.status === 404 ? 'Este servicio no está disponible.'
        : respuesta.status === 400 ? 'El identificador del servicio no es válido.'
          : 'No pudimos cargar el servicio. Intenta nuevamente.', respuesta.status)
    }
    let datos
    try { datos = await respuesta.json() } catch { throw fallo('El servidor devolvió una respuesta de servicio inválida.') }
    if (!datos || !datos.servicio || datos.moneda !== 'CLP' || !Object.hasOwn(datos, 'caracteristicas')
      || !(datos.fechaFin === null || fechaValida(datos.fechaFin))) {
      throw fallo('El servidor devolvió un detalle de servicio incompleto.')
    }
    const servicio = normalizarServicioApi(datos.servicio)
    if (servicio.id !== Number(id)) throw fallo('El servidor devolvió el detalle de otro servicio.')
    return { servicio, fechaFin: datos.fechaFin, caracteristicas: datos.caracteristicas }
  } catch (error) {
    if (signal?.aborted) throw error
    if (controlador.signal.aborted) throw fallo('El servicio está tardando demasiado. Intenta nuevamente.')
    if (error instanceof TypeError) throw fallo('No pudimos conectar con el servicio. Intenta nuevamente.')
    throw error
  } finally {
    clearTimeout(limite)
    signal?.removeEventListener('abort', cancelar)
  }
}

export function regresoAServicios(valor) {
  const base = '/catalogo/servicios'
  return typeof valor === 'string' && (valor === base || valor.startsWith(base + '?')) ? valor : base
}
