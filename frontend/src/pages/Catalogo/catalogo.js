// La página consulta la API. Esta caché solo conserva los productos ya consultados
// para las pantallas locales de carrito/deseos, que todavía usan lectura síncrona.
export const CLAVE_PRODUCTOS = 'laguito-libre.catalogo-api.v1'
const productosDeSesion = new Map()
const ENTERO_MAXIMO = 2147483647
const ORDENES = ['recientes', 'precio_asc', 'precio_desc', 'calificacion_desc', 'nombre_asc']
const CAMPOS_FILTRO = ['q', 'buscar', 'categoria', 'categoriaId', 'precioMin', 'precioMax', 'calificacion', 'calificacionMin', 'orden', 'pagina', 'tamanoPagina']

const texto = (valor) => typeof valor === 'string' ? valor : ''
const entero = (valor) => Number.isSafeInteger(valor) && valor >= 0

export function pesos(valor) {
  return valor.toLocaleString('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })
}

function normalizarCategoria(categoria) {
  if (!categoria || !Number.isInteger(categoria.id) || categoria.id < 1 || !texto(categoria.nombre).trim()) {
    throw new Error('El servidor devolvió una categoría inválida.')
  }
  return { id: categoria.id, nombre: categoria.nombre }
}

export function normalizarProductoApi(producto) {
  if (!producto || !Number.isInteger(producto.id) || producto.id < 1 || !texto(producto.nombre).trim()
    || !entero(producto.precio) || !entero(producto.precioBase) || producto.precio > producto.precioBase
    || !entero(producto.stockDisponible) || !Array.isArray(producto.categorias)
    || !entero(producto.totalResenas) || typeof producto.tieneVariantes !== 'boolean'
    || !(producto.calificacion === null || typeof producto.calificacion === 'number'
      && Number.isFinite(producto.calificacion) && producto.calificacion >= 0 && producto.calificacion <= 5)) {
    throw new Error('El servidor devolvió un producto inválido.')
  }
  const categorias = producto.categorias.map(normalizarCategoria)
  return {
    // El carrito y los deseos existentes utilizan IDs de texto.
    id: String(producto.id),
    nombre: producto.nombre,
    descripcion: texto(producto.descripcion),
    precio: producto.precio,
    precioAnterior: producto.precio < producto.precioBase ? producto.precioBase : 0,
    stock: producto.stockDisponible,
    categoria: categorias.map((c) => c.nombre).join(' · ') || 'Sin categoría',
    categorias,
    vendedor: texto(producto.tiendaNombre),
    emprendedorId: texto(producto.emprendedorId),
    calificacion: producto.calificacion,
    totalResenas: producto.totalResenas,
    tieneVariantes: producto.tieneVariantes,
    edadMinima: producto.edadMinima,
    // El listado público actual no proporciona imágenes ni costos de envío.
    imagen: '',
    precioEnvio: null,
  }
}

function normalizarPagina(datos) {
  if (!datos || !Array.isArray(datos.items) || !Array.isArray(datos.categoriasDisponibles)
    || !entero(datos.total) || !entero(datos.totalPaginas)
    || !Number.isInteger(datos.pagina) || datos.pagina < 1
    || !Number.isInteger(datos.tamanoPagina) || datos.tamanoPagina < 1 || datos.tamanoPagina > 100
    || typeof datos.tienePaginaAnterior !== 'boolean' || typeof datos.tienePaginaSiguiente !== 'boolean'
    || datos.moneda !== 'CLP') {
    throw new Error('El servidor devolvió una respuesta de catálogo incompleta.')
  }
  return {
    productos: datos.items.map(normalizarProductoApi),
    categorias: datos.categoriasDisponibles.map(normalizarCategoria),
    pagina: datos.pagina,
    tamanoPagina: datos.tamanoPagina,
    total: datos.total,
    totalPaginas: datos.totalPaginas,
    tienePaginaAnterior: datos.tienePaginaAnterior,
    tienePaginaSiguiente: datos.tienePaginaSiguiente,
  }
}

export function urlProductos() {
  const configurada = texto(import.meta.env?.VITE_API_URL).trim().replace(/\/+$/, '')
  const base = configurada || 'http://localhost:7173'
  return base.endsWith('/api') ? base + '/productos' : base + '/api/productos'
}

export async function consultarCatalogo(consulta, { signal } = {}) {
  const controlador = new AbortController()
  const cancelar = () => controlador.abort()
  if (signal?.aborted) cancelar()
  else signal?.addEventListener('abort', cancelar, { once: true })
  const limite = setTimeout(cancelar, 20000)
  try {
    const respuesta = await fetch(urlProductos() + '?' + consulta, {
      signal: controlador.signal,
      headers: { Accept: 'application/json' },
    })
    if (!respuesta.ok) {
      let detalle = null
      try { detalle = await respuesta.json() } catch { /* No se muestra HTML de errores. */ }
      const mensajes = detalle?.errors && typeof detalle.errors === 'object'
        ? Object.values(detalle.errors).flat().filter((v) => typeof v === 'string')
        : []
      const mensaje = respuesta.status === 400
        ? 'Revisa los filtros de búsqueda.' + (mensajes.length ? ' ' + mensajes.join(' ') : '')
        : 'No pudimos cargar el catálogo. Intenta nuevamente.'
      throw new Error(mensaje)
    }
    let datos
    try { datos = await respuesta.json() } catch { throw new Error('El servidor devolvió una respuesta de catálogo inválida.') }
    return normalizarPagina(datos)
  } catch (error) {
    if (signal?.aborted) throw error
    if (controlador.signal.aborted) throw new Error('El catálogo está tardando demasiado. Intenta nuevamente.')
    if (error instanceof TypeError) throw new Error('No pudimos conectar con el catálogo. Intenta nuevamente.')
    throw error
  } finally {
    clearTimeout(limite)
    signal?.removeEventListener('abort', cancelar)
  }
}

function productoGuardadoValido(producto) {
  return producto && typeof producto.id === 'string' && producto.id.trim()
    && texto(producto.nombre).trim() && entero(producto.precio) && entero(producto.stock)
}

// Se conserva esta firma síncrona para los módulos existentes de carrito/deseos.
// Nunca utiliza el florero de ejemplo ni la clave del antiguo catálogo simulado.
export function cargarCatalogo(almacenamiento) {
  try {
    const storage = almacenamiento ?? window.localStorage
    const guardados = JSON.parse(storage.getItem(CLAVE_PRODUCTOS) ?? '[]')
    if (!Array.isArray(guardados) || !guardados.every(productoGuardadoValido)) throw new Error('Caché inválida')
    const porId = new Map(guardados.map((p) => [p.id, p]))
    productosDeSesion.forEach((p, id) => porId.set(id, p))
    return { productos: [...porId.values()], error: '' }
  } catch {
    if (productosDeSesion.size) return { productos: [...productosDeSesion.values()], error: '' }
    return { productos: [], error: 'No se pudieron leer los productos consultados. Vuelve al catálogo e inténtalo nuevamente.' }
  }
}

export function recordarProductosConsultados(productos) {
  const anteriores = cargarCatalogo()
  const porId = new Map(anteriores.productos.map((p) => [p.id, p]))
  productos.forEach((p) => porId.set(p.id, p))
  porId.forEach((p, id) => productosDeSesion.set(id, p))
  try { window.localStorage.setItem(CLAVE_PRODUCTOS, JSON.stringify([...porId.values()])) } catch {
    // Una restricción de almacenamiento no impide mostrar la respuesta de la API.
  }
}

function enteroDesdeTexto(valor, minimo, maximo) {
  if (!/^\d+$/.test(valor)) return NaN
  const numero = Number(valor)
  return Number.isSafeInteger(numero) && numero >= minimo && numero <= maximo ? numero : NaN
}

export function leerFiltros(parametros) {
  const q = parametros.get('q') ?? parametros.get('buscar') ?? ''
  const categoria = parametros.get('categoriaId') ?? parametros.get('categoria') ?? ''
  const precioMinTexto = parametros.get('precioMin') ?? ''
  const precioMaxTexto = parametros.get('precioMax') ?? ''
  const precioMin = precioMinTexto === '' ? null : enteroDesdeTexto(precioMinTexto, 0, ENTERO_MAXIMO)
  const precioMax = precioMaxTexto === '' ? null : enteroDesdeTexto(precioMaxTexto, 0, ENTERO_MAXIMO)
  const calificacionTexto = parametros.get('calificacion') ?? parametros.get('calificacionMin') ?? ''
  const calificacion = calificacionTexto === '' ? 0 : Number(calificacionTexto)
  const pagina = enteroDesdeTexto(parametros.get('pagina') ?? '1', 1, ENTERO_MAXIMO)
  const tamanoPagina = enteroDesdeTexto(parametros.get('tamanoPagina') ?? '12', 1, 100)
  const orden = (parametros.get('orden') ?? 'recientes').trim().toLowerCase()
  const errores = {}
  if (q.trim().length > 100) errores.q = 'La búsqueda puede tener hasta 100 caracteres.'
  if (categoria && Number.isNaN(enteroDesdeTexto(categoria, 1, ENTERO_MAXIMO))) errores.categoria = 'Selecciona una categoría válida.'
  if (Number.isNaN(precioMin)) errores.precioMin = 'Ingresa un precio entero entre 0 y 2.147.483.647.'
  if (Number.isNaN(precioMax)) errores.precioMax = 'Ingresa un precio entero entre 0 y 2.147.483.647.'
  if (precioMin !== null && precioMax !== null && precioMin > precioMax) {
    errores.precioMin = 'El mínimo debe ser menor o igual al máximo.'
    errores.precioMax = 'El máximo debe ser mayor o igual al mínimo.'
  }
  if (calificacionTexto !== '' && (!/^\d+(\.\d+)?$/.test(calificacionTexto) || !Number.isFinite(calificacion) || calificacion < 0 || calificacion > 5)) {
    errores.calificacion = 'Selecciona una calificación entre 0 y 5.'
  }
  if (Number.isNaN(pagina)) errores.pagina = 'La página debe ser un entero mayor o igual a 1.'
  if (Number.isNaN(tamanoPagina)) errores.tamanoPagina = 'El tamaño de página debe estar entre 1 y 100.'
  if ((pagina - 1) * tamanoPagina > ENTERO_MAXIMO) errores.pagina = 'La página solicitada supera el límite permitido.'
  if (!ORDENES.includes(orden)) errores.orden = 'Selecciona un orden válido.'
  return { q, categoria, precioMinTexto, precioMaxTexto, precioMin, precioMax,
    calificacion: errores.calificacion ? 0 : calificacion,
    pagina: Number.isNaN(pagina) ? 1 : pagina,
    tamanoPagina: Number.isNaN(tamanoPagina) ? 12 : tamanoPagina,
    orden: errores.orden ? 'recientes' : orden, errores }
}

export function construirConsulta(filtros) {
  const consulta = new URLSearchParams({ pagina: String(filtros.pagina), tamanoPagina: String(filtros.tamanoPagina), orden: filtros.orden })
  if (filtros.q.trim()) consulta.set('buscar', filtros.q.trim())
  if (filtros.categoria) consulta.set('categoriaId', filtros.categoria)
  if (filtros.precioMin !== null) consulta.set('precioMin', String(filtros.precioMin))
  if (filtros.precioMax !== null) consulta.set('precioMax', String(filtros.precioMax))
  if (filtros.calificacion > 0) consulta.set('calificacionMin', String(filtros.calificacion))
  return consulta.toString()
}

export function actualizarFiltro(parametros, campo, valor) {
  const siguientes = new URLSearchParams(parametros)
  if (campo === 'q') siguientes.delete('buscar')
  if (campo === 'categoriaId') siguientes.delete('categoria')
  if (campo === 'calificacion') siguientes.delete('calificacionMin')
  if (valor === '' || valor === null) siguientes.delete(campo)
  else siguientes.set(campo, String(valor))
  if (campo !== 'pagina') siguientes.delete('pagina')
  return siguientes
}

export function limpiarFiltros(parametros) {
  const siguientes = new URLSearchParams(parametros)
  CAMPOS_FILTRO.forEach((campo) => siguientes.delete(campo))
  return siguientes
}

// Compatibilidad con otras pantallas antiguas que importen estos auxiliares.
export function obtenerCategorias(productos) {
  return [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, 'es'))
}

export function filtrarProductos(productos, filtros) {
  if (Object.keys(filtros.errores).length) return []
  const comparar = (valor) => texto(valor).toLocaleLowerCase('es').trim()
  return productos.filter((p) => (!filtros.q || comparar(p.nombre + ' ' + p.descripcion).includes(comparar(filtros.q)))
    && (!filtros.categoria || p.categorias?.some((c) => String(c.id) === filtros.categoria))
    && (filtros.precioMin === null || p.precio >= filtros.precioMin)
    && (filtros.precioMax === null || p.precio <= filtros.precioMax)
    && (filtros.calificacion === 0 || p.calificacion !== null && p.calificacion >= filtros.calificacion))
}
