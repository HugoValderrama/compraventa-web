import { apiFetch } from '../services/api' // ajusta la ruta si api.js está en otra carpeta
import { pesos } from '../utils/formatos'

// Textos que ya usa la pantalla. El "Cancelada" no existe en la API.
export const ESTADOS = {
  PENDIENTE: 'Pendiente de respuesta',
  RESPONDIDA: 'Respondida',
  ACEPTADA: 'Aceptada',
  EXPIRADA: 'Expirada',
  CANCELADA: 'Cancelada',
}

// Estado de la API -> estado de la pantalla
const ESTADO_DESDE_API = {
  Solicitada: ESTADOS.PENDIENTE,
  Respondida: ESTADOS.RESPONDIDA,
  'Aceptada por el cliente': ESTADOS.ACEPTADA,
  Expirada: ESTADOS.EXPIRADA,
}

// Convierte la cotización de la API a la forma que usan las pantallas.
function aSolicitud(c) {
  const items = c.items.map((i) => ({
    tipo: i.tipo,
    id: i.id,
    nombre: i.nombre,
    cantidad: i.cantidad,
    precioUnitario: i.precioUnitario,
    ubicacion: `${pesos(i.precioUnitario)} c/u`, // la API no trae ubicación: se muestra el precio
  }))

  const estado = ESTADO_DESDE_API[c.estado] ?? c.estado
  const respondida = estado === ESTADOS.RESPONDIDA || estado === ESTADOS.ACEPTADA

  return {
    id: String(c.id),
    codigo: `C${String(c.id).padStart(3, '0')}`,
    fecha: `${c.fecha}T00:00:00`,
    estado,
    cliente: { nombre: c.clienteNombre },
    titulo: items.length > 1 ? `${items[0].nombre} y ${items.length - 1} más` : (items[0]?.nombre ?? 'Cotización'),
    mensaje: `Solicita: ${items.map((i) => `${i.cantidad} × ${i.nombre}`).join(', ')}.`,
    items,
    total: c.precio,
    respuesta: respondida
      ? { precioTotal: c.precio, envio: 0, validaHasta: c.validez }
      : null,
  }
}

export async function obtenerSolicitudes() {
  const lista = await apiFetch('/cotizaciones-recibidas')
  return lista.map(aSolicitud)
}

// Días entre hoy y una fecha 'aaaa-mm-dd' (en hora local)
function diasHasta(iso) {
  const [a, m, d] = iso.split('-').map(Number)
  const hoy = new Date()
  const destino = Date.UTC(a, m - 1, d)
  const origen = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  return Math.round((destino - origen) / 86400000)
}

// respuesta: { validaHasta: 'aaaa-mm-dd', items: [{ tipo, id, precioUnitario }] }
export async function responderSolicitud(id, respuesta) {
  const actualizada = await apiFetch(`/cotizaciones-recibidas/${id}/responder`, {
    method: 'POST',
    body: JSON.stringify({
      validezDias: diasHasta(respuesta.validaHasta),
      items: respuesta.items,
    }),
  })
  return aSolicitud(actualizada)
}