import { solicitarComunidad } from './comunidadApi'

export async function getDashboard(periodo = '30d', { signal } = {}) {
  const d = await solicitarComunidad('/emprendedor/dashboard?periodo=' + encodeURIComponent(periodo), { signal })
  if (!d.ventas || !Array.isArray(d.serie) || !Array.isArray(d.stockCritico) || !Array.isArray(d.pedidosRecientes)
    || !Array.isArray(d.topProductos) || !d.publicaciones || !d.pagosPorEstado || d.periodo !== periodo) {
    throw new Error('La respuesta del dashboard no tiene el formato esperado.')
  }
  return d
}
