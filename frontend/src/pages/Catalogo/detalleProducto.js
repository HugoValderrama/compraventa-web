import { normalizarProductoApi, urlProductos } from './catalogo.js'

const entero = (valor) => Number.isSafeInteger(valor) && valor >= 0
const textoOpcional = (valor) => valor === null || typeof valor === 'string'
const fechaValida = (valor) => typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor)

export function leerIdProducto(valor) {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return null
  const id = Number(valor)
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? String(id) : null
}

function errorDetalle(mensaje, estado = 0) {
  const error = new Error(mensaje)
  error.estado = estado
  return error
}

function normalizarDetalle(datos) {
  if (!datos || !datos.producto || !Array.isArray(datos.variantes)
    || !Object.hasOwn(datos, 'caracteristicas') || datos.moneda !== 'CLP'
    || !fechaValida(datos.producto.fechaPublicacion)
    || !(datos.fechaFin === null || fechaValida(datos.fechaFin))) {
    throw errorDetalle('El servidor devolvió un detalle de producto incompleto.')
  }
  const producto = normalizarProductoApi(datos.producto)
  const variantes = datos.variantes.map((variante) => {
    if (!variante || !Number.isInteger(variante.id) || variante.id < 1
      || typeof variante.sku !== 'string' || !variante.sku.trim()
      || !textoOpcional(variante.talla) || !textoOpcional(variante.color) || !textoOpcional(variante.material)
      || !entero(variante.precioVariante) || !entero(variante.stockDisponible)
      || typeof variante.disponible !== 'boolean'
      || variante.disponible !== (variante.stockDisponible > 0)) {
      throw errorDetalle('El servidor devolvió una variante inválida.')
    }
    return { ...variante }
  })
  if (producto.tieneVariantes !== (variantes.length > 0)) {
    throw errorDetalle('El servidor devolvió un detalle de producto incompleto.')
  }
  return { producto: { ...producto, fechaPublicacion: datos.producto.fechaPublicacion },
    fechaFin: datos.fechaFin, caracteristicas: datos.caracteristicas, variantes }
}

export async function consultarDetalleProducto(valor, { signal } = {}) {
  const id = leerIdProducto(valor)
  if (!id) throw errorDetalle('El identificador del producto no es válido.', 400)
  const controlador = new AbortController()
  const cancelar = () => controlador.abort()
  if (signal?.aborted) cancelar()
  else signal?.addEventListener('abort', cancelar, { once: true })
  const limite = setTimeout(cancelar, 20000)
  try {
    const respuesta = await fetch(urlProductos() + '/' + encodeURIComponent(id), {
      signal: controlador.signal, headers: { Accept: 'application/json' },
    })
    if (!respuesta.ok) {
      const mensaje = respuesta.status === 404 ? 'Este producto no está disponible.'
        : respuesta.status === 400 ? 'El identificador del producto no es válido.'
          : 'No pudimos cargar el producto. Intenta nuevamente.'
      throw errorDetalle(mensaje, respuesta.status)
    }
    let datos
    try { datos = await respuesta.json() } catch { throw errorDetalle('El servidor devolvió una respuesta de producto inválida.') }
    const detalle = normalizarDetalle(datos)
    if (detalle.producto.id !== id) throw errorDetalle('El servidor devolvió un detalle de producto incompleto.')
    return detalle
  } catch (error) {
    if (signal?.aborted) throw error
    if (controlador.signal.aborted) throw errorDetalle('El producto está tardando demasiado. Intenta nuevamente.')
    if (error instanceof TypeError) throw errorDetalle('No pudimos conectar con el producto. Intenta nuevamente.')
    throw error
  } finally {
    clearTimeout(limite)
    signal?.removeEventListener('abort', cancelar)
  }
}

// DATE de PostgreSQL no representa un instante UTC: se conserva el día recibido.
export function fechaProducto(valor) {
  return fechaValida(valor) ? valor.split('-').reverse().join('-') : 'Sin especificar'
}

function etiqueta(valor) {
  const legible = String(valor).replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, '$1 $2').replace(/[_-]+/g, ' ')
  return legible.charAt(0).toLocaleUpperCase('es') + legible.slice(1)
}

function valorLegible(valor) {
  if (valor === null) return 'Sin especificar'
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No'
  if (typeof valor === 'number') return valor.toLocaleString('es-CL', { maximumFractionDigits: 20 })
  return String(valor)
}

export function caracteristicasProducto(datos) {
  const filas = []
  function agregar(valor, ruta) {
    if (Array.isArray(valor)) {
      if (valor.length === 0) return
      if (valor.every((item) => item === null || typeof item !== 'object')) {
        filas.push({ nombre: ruta.join(' · ') || 'Información', valor: valor.map(valorLegible).join(', ') })
      } else valor.forEach((item, indice) => agregar(item, [...ruta, 'Opción ' + (indice + 1)]))
    } else if (valor !== null && typeof valor === 'object') {
      Object.entries(valor).sort(([a], [b]) => a.localeCompare(b, 'es')).forEach(([clave, item]) => agregar(item, [...ruta, etiqueta(clave)]))
    } else filas.push({ nombre: ruta.join(' · ') || 'Información', valor: valorLegible(valor) })
  }
  if (datos !== null) agregar(datos, [])
  return filas
}

export function regresoAlCatalogo(desde) {
  return typeof desde === 'string' && (desde === '/catalogo' || desde.startsWith('/catalogo?')) ? desde : '/catalogo'
}
