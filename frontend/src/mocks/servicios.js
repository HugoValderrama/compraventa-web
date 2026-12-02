import { apiFetch } from '../services/api' // ajusta la ruta si tu api.js está en otra carpeta

export const MODALIDADES = ['Presencial', 'Online', 'Mixto']

export const UNIDADES_COBRO = [
  { valor: 'persona', etiqueta: 'Por persona' },
  { valor: 'hora', etiqueta: 'Por hora' },
  { valor: 'servicio', etiqueta: 'Por servicio' },
]

export const RESTRICCIONES_EDAD = ['Ninguna', 'Solo mayores de 18 años']

// Categorías reales: el backend solo acepta nombres que existan en la base de datos.
// Se llena con GET /api/categories al cargar el módulo (puente temporal hasta que
// el formulario llame a obtenerCategorias()).
export const CATEGORIAS = []

export async function obtenerCategorias() {
  const respuesta = await apiFetch('/categorias')
  const lista = Array.isArray(respuesta) ? respuesta : (respuesta?.data ?? [])
  const nombres = []
  const recorrer = (items) =>
    items.forEach((c) => {
      nombres.push(c.nombre)
      recorrer(c.subcategorias ?? [])
    })
  recorrer(lista)
  CATEGORIAS.splice(0, CATEGORIAS.length, ...nombres)
  return nombres
}

obtenerCategorias().catch(() => {})

// La API aún no entrega el proveedor, las preguntas ni las reseñas del servicio.
const PROVEEDOR_PROPIO = { nombre: 'Emprendedor', calificacion: null, totalResenas: 0 }

const desdeApi = (s) => ({
  incluye: '',
  proveedor: PROVEEDOR_PROPIO,
  preguntas: [],
  resenas: [],
  ...s,
  id: String(s.id), // las pantallas comparan ids como texto (vienen de la URL)
})

// Frontend -> API: números reales y sin campos que la API no recibe.
const aCuerpo = (datos) => {
  const cuerpo = { ...datos, precio: Number(datos.precio), cupos: Number(datos.cupos) }
  ;['id', 'estado', 'emprendedorId', 'proveedor', 'preguntas', 'resenas', 'oferta'].forEach(
    (campo) => delete cuerpo[campo]
  )
  return cuerpo
}

// GET /api/me/servicios
export async function obtenerServicios() {
  const lista = await apiFetch('/me/servicios')
  return lista.map(desdeApi)
}

// GET /api/servicios/:id   (público; un servicio pausado solo lo ve su dueño)
export async function obtenerServicio(id) {
  return desdeApi(await apiFetch(`/servicios/${id}`))
}

// POST /api/servicios
export async function crearServicio(datos) {
  const creado = await apiFetch('/servicios', { method: 'POST', body: JSON.stringify(aCuerpo(datos)) })
  return desdeApi(creado)
}

// PUT /api/servicios/:id   (no cambia el estado)
export async function actualizarServicio(id, datos) {
  const editado = await apiFetch(`/servicios/${id}`, { method: 'PUT', body: JSON.stringify(aCuerpo(datos)) })
  return desdeApi(editado)
}

// DELETE /api/servicios/:id   (409 si tiene contrataciones o evaluaciones: hay que pausarlo)
export async function eliminarServicio(id) {
  await apiFetch(`/servicios/${id}`, { method: 'DELETE' })
  return { id }
}

// PATCH /api/servicios/:id/estado   cuerpo: { estado: 'Activo' | 'Pausado' }
export async function cambiarEstadoServicio(id, estado) {
  const actualizado = await apiFetch(`/servicios/${id}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  })
  return desdeApi(actualizado)
}