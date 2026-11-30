const MAXIMO = 2147483647
const entero = (valor, minimo = 0, maximo = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(valor) && valor >= minimo && valor <= maximo
const texto = (valor) => typeof valor === 'string'

function validarUbicaciones(valores) {
  if (!Array.isArray(valores) || valores.some((valor) => !valor || !entero(valor.id, 1, MAXIMO) || !texto(valor.nombre) || !valor.nombre.trim())
    || new Set(valores.map((valor) => valor.id)).size !== valores.length) {
    throw new Error('El servidor devolvió categorías o comunas de servicios inválidas.')
  }
  return valores.map(({ id, nombre }) => ({ id, nombre }))
}

export function normalizarServicioApi(servicio) {
  if (!servicio || !entero(servicio.id, 1, MAXIMO) || !texto(servicio.nombre) || !servicio.nombre.trim()
    || !(servicio.descripcion === null || texto(servicio.descripcion))
    || !entero(servicio.precioBase, 0, MAXIMO) || !entero(servicio.precio, 0, servicio.precioBase)
    || typeof servicio.enOferta !== 'boolean' || servicio.enOferta !== (servicio.precio < servicio.precioBase)
    || !entero(servicio.totalResenas) || !entero(servicio.edadMinima, 0, MAXIMO)
    || !(servicio.calificacion === null || typeof servicio.calificacion === 'number' && Number.isFinite(servicio.calificacion) && servicio.calificacion >= 1 && servicio.calificacion <= 5)
    || (servicio.totalResenas === 0) !== (servicio.calificacion === null)
    || !texto(servicio.fechaPublicacion) || !/^\d{4}-\d{2}-\d{2}$/.test(servicio.fechaPublicacion)
    || !texto(servicio.emprendedorId) || !texto(servicio.tiendaNombre)) {
    throw new Error('El servidor devolvió un servicio inválido.')
  }
  return { id: servicio.id, nombre: servicio.nombre, descripcion: servicio.descripcion,
    precioBase: servicio.precioBase, precio: servicio.precio, enOferta: servicio.enOferta,
    calificacion: servicio.calificacion, totalResenas: servicio.totalResenas, edadMinima: servicio.edadMinima,
    fechaPublicacion: servicio.fechaPublicacion, emprendedorId: servicio.emprendedorId, tiendaNombre: servicio.tiendaNombre,
    categorias: validarUbicaciones(servicio.categorias), comunas: validarUbicaciones(servicio.comunas) }
}

function normalizarPagina(datos) {
  if (!datos || !Array.isArray(datos.items) || !entero(datos.pagina, 1, MAXIMO) || !entero(datos.tamanoPagina, 1, 100)
    || !entero(datos.total) || !entero(datos.totalPaginas) || datos.moneda !== 'CLP'
    || datos.totalPaginas !== Math.ceil(datos.total / datos.tamanoPagina)
    || datos.tienePaginaAnterior !== (datos.pagina > 1 && datos.total > 0)
    || datos.tienePaginaSiguiente !== (datos.pagina < datos.totalPaginas)
    || datos.items.length > datos.tamanoPagina || datos.items.length > datos.total) {
    throw new Error('El servidor devolvió una respuesta de servicios incompleta.')
  }
  const servicios = datos.items.map(normalizarServicioApi)
  if (new Set(servicios.map((s) => s.id)).size !== servicios.length) throw new Error('El servidor devolvió servicios repetidos.')
  return { servicios, categorias: validarUbicaciones(datos.categoriasDisponibles), pagina: datos.pagina,
    tamanoPagina: datos.tamanoPagina, total: datos.total, totalPaginas: datos.totalPaginas }
}

export function urlServicios() {
  const base = (typeof import.meta.env?.VITE_API_URL === 'string' ? import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '') : '') || 'http://localhost:7173'
  return base.endsWith('/api') ? base + '/servicios' : base + '/api/servicios'
}

export async function consultarServiciosPublicos(consulta, { signal } = {}) {
  const controlador = new AbortController()
  const cancelar = () => controlador.abort()
  if (signal?.aborted) cancelar()
  else signal?.addEventListener('abort', cancelar, { once: true })
  const temporizador = setTimeout(cancelar, 20000)
  try {
    const respuesta = await fetch(urlServicios() + (consulta ? '?' + consulta : ''), {
      headers: { Accept: 'application/json' }, signal: controlador.signal,
    })
    if (!respuesta.ok) {
      throw new Error(respuesta.status === 400 ? 'Revisa los filtros de búsqueda de servicios.' : 'No pudimos cargar los servicios. Intenta nuevamente.')
    }
    let datos
    try { datos = await respuesta.json() } catch { throw new Error('El servidor devolvió una respuesta de servicios inválida.') }
    return normalizarPagina(datos)
  } catch (error) {
    if (signal?.aborted) throw error
    if (controlador.signal.aborted) throw new Error('La consulta de servicios está tardando demasiado. Intenta nuevamente.')
    if (error instanceof TypeError) throw new Error('No pudimos conectar con el catálogo de servicios. Intenta nuevamente.')
    throw error
  } finally {
    clearTimeout(temporizador)
    signal?.removeEventListener('abort', cancelar)
  }
}
