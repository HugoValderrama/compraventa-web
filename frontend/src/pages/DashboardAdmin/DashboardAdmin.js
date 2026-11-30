// Resumen del marketplace para el Dashboard Admin, armado con la API (GET /admin/dashboard).
import { apiFetch } from '../../services/api'

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const pad = (n) => String(n).padStart(2, '0')
const aISO = (f) => `${f.getFullYear()}-${pad(f.getMonth() + 1)}-${pad(f.getDate())}`

export async function obtenerDashboardAdmin() {
  const hoy = new Date()
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
  const inicioSemestre = new Date(hoy.getFullYear(), hoy.getMonth() - 5, 1)

  // Una consulta del mes actual y otra de los últimos 6 meses (para el gráfico y la variación).
  const [mes, semestre] = await Promise.all([
    apiFetch(`/admin/dashboard?desde=${aISO(inicioMes)}&hasta=${aISO(hoy)}`),
    apiFetch(`/admin/dashboard?desde=${aISO(inicioSemestre)}&hasta=${aISO(hoy)}`),
  ])

  // Ventas pagadas por mes, a partir de la serie diaria
  const ventasMensuales = Array.from({ length: 6 }, (_, i) => {
    const f = new Date(hoy.getFullYear(), hoy.getMonth() - 5 + i, 1)
    const prefijo = `${f.getFullYear()}-${pad(f.getMonth() + 1)}`
    const monto = semestre.ventasPorDia
      .filter((p) => p.dia.startsWith(prefijo))
      .reduce((suma, p) => suma + p.monto, 0)
    return { mes: MESES[f.getMonth()], monto }
  })

  // Variación contra el mes anterior (el mes actual aún está en curso)
  const actual = ventasMensuales[5].monto
  const anterior = ventasMensuales[4].monto
  const variacion = anterior === 0 ? 0 : Math.round(((actual - anterior) / anterior) * 100)

  return {
    actualizado: hoy.toISOString(),

    ventas: {
      mes: new Intl.DateTimeFormat('es-CL', { month: 'long' }).format(hoy),
      monto: mes.ventas.montoTotal,
      pedidosPagados: mes.ventas.cantidad,
      variacion,
    },

    usuarios: {
      total: mes.usuarios.total,
      emprendedores: mes.usuarios.emprendedores,
      administradores: mes.usuarios.administradores,
    },

    publicaciones: {
      activas: mes.catalogo.productosActivos + mes.catalogo.serviciosActivos,
      productos: mes.catalogo.productosActivos,
      servicios: mes.catalogo.serviciosActivos,
    },

    // Devoluciones pendientes de los últimos 6 meses
    casos: {
      porResolver: semestre.devoluciones.pendientes,
      enRevision: semestre.devoluciones.pendientes,
      aprobados: semestre.devoluciones.aprobadas,
    },

    // La API aún no tiene moderación, verificación de usuarios ni mensajes sin responder.
    pendientes: {
      publicacionesPorModerar: '—',
      devolucionesEnRevision: semestre.devoluciones.pendientes,
      usuariosPorVerificar: '—',
      mensajesSinResponder: '—',
    },

    graficos: {
      ventasMensuales,
      pedidosPorEstado: Object.entries(mes.ventas.porEstadoPago).map(([estado, cantidad]) => ({
        estado,
        cantidad,
      })),
      calificaciones: semestre.distribucionCalificaciones.map((c) => ({
        estrellas: `${c.estrellas}★`,
        cantidad: c.cantidad,
      })),
    },

    actividad: mes.ventasRecientes.map((v) => ({
      id: String(v.id),
      cliente: v.cliente,
      emprendedor: v.emprendedor,
      detalle: v.detalle || 'Venta',
      total: v.total,
      estado: v.estado,
      fecha: v.fecha,
    })),
  }
}