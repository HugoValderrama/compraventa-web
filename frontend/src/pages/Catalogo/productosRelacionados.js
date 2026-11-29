import { normalizarProductoApi, urlProductos } from './catalogo.js'
import { leerIdProducto } from './detalleProducto.js'

function errorRelacionados(mensaje, estado = 0) {
  const error = new Error(mensaje)
  error.estado = estado
  return error
}

function normalizarRelacionados(datos, id, limite) {
  if (!datos || datos.productoId !== Number(id) || datos.moneda !== 'CLP'
    || !Array.isArray(datos.items) || datos.items.length > limite) {
    throw errorRelacionados('El servidor devolvió una respuesta de productos relacionados incompleta.')
  }
  const productos = datos.items.map(normalizarProductoApi)
  if (productos.some((producto) => producto.id === id)
    || new Set(productos.map((producto) => producto.id)).size !== productos.length) {
    throw errorRelacionados('El servidor devolvió una respuesta de productos relacionados inválida.')
  }
  return productos
}

export async function consultarProductosRelacionados(valor, { signal, limite = 4 } = {}) {
  const id = leerIdProducto(valor)
  if (!id) throw errorRelacionados('El identificador del producto no es válido.', 400)
  if (!Number.isInteger(limite) || limite < 1 || limite > 12) {
    throw errorRelacionados('La cantidad de productos relacionados debe estar entre 1 y 12.', 400)
  }
  const controlador = new AbortController()
  const cancelar = () => controlador.abort()
  if (signal?.aborted) cancelar()
  else signal?.addEventListener('abort', cancelar, { once: true })
  const tiempoLimite = setTimeout(cancelar, 20000)
  try {
    const respuesta = await fetch(urlProductos() + '/' + encodeURIComponent(id) + '/relacionados?limite=' + limite, {
      signal: controlador.signal, headers: { Accept: 'application/json' },
    })
    if (!respuesta.ok) {
      const mensaje = respuesta.status === 404
        ? 'El producto ya no está disponible para consultar sus relacionados.'
        : 'No pudimos cargar los productos relacionados. Intenta nuevamente.'
      throw errorRelacionados(mensaje, respuesta.status)
    }
    let datos
    try { datos = await respuesta.json() } catch { throw errorRelacionados('El servidor devolvió una respuesta de productos relacionados inválida.') }
    return normalizarRelacionados(datos, id, limite)
  } catch (error) {
    if (signal?.aborted) throw error
    if (controlador.signal.aborted) throw errorRelacionados('Los productos relacionados están tardando demasiado. Intenta nuevamente.')
    if (error instanceof TypeError) throw errorRelacionados('No pudimos conectar para cargar los productos relacionados. Intenta nuevamente.')
    throw error
  } finally {
    clearTimeout(tiempoLimite)
    signal?.removeEventListener('abort', cancelar)
  }
}
