import { apiFetch } from '../../services/api' // ajusta la ruta si api.js está en otra carpeta

// Los de la pantalla. "Reembolsada" ya no se usa: en la API el estado final es "Aprobada".
export const ESTADOS_DEVOLUCION = {
  EN_REVISION: 'En revisión',
  APROBADA: 'Aprobada',
  REEMBOLSADA: 'Reembolsada',
  RECHAZADA: 'Rechazada',
}

const ESTADO_DESDE_API = {
  Pendiente: ESTADOS_DEVOLUCION.EN_REVISION,
  Aprobada: ESTADOS_DEVOLUCION.APROBADA,
  Rechazada: ESTADOS_DEVOLUCION.RECHAZADA,
}

const idVisible = (n) => `DEV-${String(n).padStart(3, '0')}`
const idNumerico = (visible) => Number(String(visible).replace('DEV-', ''))

function aCaso(d) {
  return {
    id: idVisible(d.id),
    fecha: new Date(`${d.fecha}T00:00:00`).toISOString(),
    estado: ESTADO_DESDE_API[d.estado] ?? d.estado,
    pedido: String(d.ventaId),
    cliente: d.clienteNombre,
    vendedor: '—', // la API aún no entrega el vendedor
    detalle: `${d.cantidad} × ${d.productoNombre}`,
    motivo: d.motivo,
    titulo: 'Solicitud de devolución',
    comentario: `“${d.motivo}”`,
    monto: d.montoReembolso,
    fotos: [], // la API no maneja fotos
    nota: '', // la API no guarda notas internas
    destino: 'medio de pago original',
    plazo: '5–10 días hábiles',
  }
}

export async function listarDevolucionesAdmin() {
  const lista = await apiFetch('/admin/devoluciones')
  return lista.map(aCaso)
}

// accion: 'aprobar' | 'rechazar'  ('reembolsar' ya no existe)
export async function resolverDevolucionAdmin(id, accion, nota) {
  if (accion !== 'aprobar' && accion !== 'rechazar') {
    throw new Error('Este cambio de estado no está permitido.')
  }

  const actualizada = await apiFetch(`/admin/devoluciones/${idNumerico(id)}/${accion}`, {
    method: 'POST',
  })

  // La nota solo se conserva en pantalla: la API todavía no la guarda.
  return { ...aCaso(actualizada), nota }
}