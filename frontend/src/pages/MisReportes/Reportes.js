// Datos y reglas del módulo de reportes (/reportes).
// Las ventas vienen de la API: GET /api/admin/ventas (el filtrado se hace aquí, en el navegador).
import { apiFetch } from '../../services/api'

export const TIPOS_REPORTE = ['Ventas'] // otros tipos (productos, clientes) cuando existan sus tablas

export const ESTADOS_REPORTE = [
  { valor: 'Todos', etiqueta: 'Todos los estados' },
  { valor: 'Finalizada', etiqueta: 'Finalizadas' },
  { valor: 'Pendiente', etiqueta: 'Pendientes' },
  { valor: 'Cancelada', etiqueta: 'Canceladas' },
]

// Sin fechas: muestra todo el último año que entrega la API.
export const FILTROS_INICIALES = {
  tipo: 'Ventas',
  desde: '',
  hasta: '',
  estado: 'Todos',
  categoria: 'Todas',
}

export const FILTROS_VACIOS = { tipo: 'Ventas', desde: '', hasta: '', estado: 'Todos', categoria: 'Todas' }

// La API aún no entrega categorías de venta.
export const CATEGORIAS_REPORTE = []

const ESTADO_DESDE_API = { Pagada: 'Finalizada', Pendiente: 'Pendiente', Cancelada: 'Cancelada' }

// READ
export async function cargarVentas() {
  const lista = await apiFetch('/admin/ventas/resumen')

  return lista.map((v) => ({
    id: `V-${String(v.id).padStart(4, '0')}`,
    fecha: String(v.fecha).slice(0, 10), // '2026-11-29T10:30:00' -> '2026-11-29'
    cliente: v.cliente,
    total: v.total,
    estado: ESTADO_DESDE_API[v.estado] ?? v.estado,
    categoria: '',
  }))
}

/* ------------------------------- Filtros ------------------------------- */

// Devuelve el mensaje de error, o '' si los filtros son válidos.
export function errorDeFiltros({ desde, hasta }) {
  if (desde && hasta && desde > hasta) return 'La fecha «Desde» no puede ser posterior a «Hasta».'
  return ''
}

export function filtrarVentas(ventas, { desde, hasta, estado, categoria }) {
  return ventas.filter(
    (v) =>
      (!desde || v.fecha >= desde) &&
      (!hasta || v.fecha <= hasta) &&
      (estado === 'Todos' || v.estado === estado) &&
      (categoria === 'Todas' || v.categoria === categoria),
  )
}

// Más reciente primero ('desc') o más antigua primero ('asc'); a igual fecha, por número de operación.
export function ordenarVentas(ventas, direccion = 'desc') {
  const signo = direccion === 'asc' ? 1 : -1
  return [...ventas].sort((a, b) => signo * (a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id)))
}

// Ingresos y promedio cuentan solo las ventas finalizadas.
export function calcularResumen(ventas) {
  const finalizadas = ventas.filter((v) => v.estado === 'Finalizada')
  const ingresos = finalizadas.reduce((suma, v) => suma + v.total, 0)

  return {
    ingresos,
    finalizadas: finalizadas.length,
    promedio: finalizadas.length ? Math.round(ingresos / finalizadas.length) : 0,
  }
}

/* ------------------------------- Textos -------------------------------- */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const partes = (iso) => {
  const [anio, mes, dia] = iso.split('-').map(Number)
  return { anio, mes, dia }
}

// '2026-09-30' -> '30/09/2026'
export function formatearFechaReporte(iso) {
  const { anio, mes, dia } = partes(iso)
  return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${anio}`
}

// Chip del período: 'Septiembre 2026' si es un mes completo; si no, el rango.
export function etiquetaPeriodo(desde, hasta) {
  if (!desde && !hasta) return ''
  if (!desde) return `Hasta ${formatearFechaReporte(hasta)}`
  if (!hasta) return `Desde ${formatearFechaReporte(desde)}`

  const a = partes(desde)
  const b = partes(hasta)
  const mesCompleto = a.anio === b.anio && a.mes === b.mes && a.dia === 1 && b.dia === new Date(b.anio, b.mes, 0).getDate()

  if (mesCompleto) return `${MESES[a.mes - 1][0].toUpperCase()}${MESES[a.mes - 1].slice(1)} ${a.anio}`
  return `${formatearFechaReporte(desde)} – ${formatearFechaReporte(hasta)}`
}

// Subtítulo: 'Del 1 al 30 de septiembre de 2026'
export function describirPeriodo(desde, hasta) {
  if (!desde && !hasta) return 'Todas las fechas'

  const larga = ({ dia, mes, anio }) => `${dia} de ${MESES[mes - 1]} de ${anio}`
  if (!desde) return `Hasta el ${larga(partes(hasta))}`
  if (!hasta) return `Desde el ${larga(partes(desde))}`
  if (desde === hasta) return `El ${larga(partes(desde))}`

  const a = partes(desde)
  const b = partes(hasta)
  if (a.anio === b.anio && a.mes === b.mes) return `Del ${a.dia} al ${b.dia} de ${MESES[b.mes - 1]} de ${b.anio}`
  if (a.anio === b.anio) return `Del ${a.dia} de ${MESES[a.mes - 1]} al ${b.dia} de ${MESES[b.mes - 1]} de ${b.anio}`
  return `Del ${larga(a)} al ${larga(b)}`
}

export const textoResultados = (cantidad) => `${cantidad} ${cantidad === 1 ? 'resultado' : 'resultados'}`

// Chips de "Filtros activos". `quitar` dice qué campos se limpian al cerrar el chip.
export function filtrosActivos({ desde, hasta, estado, categoria }) {
  const activos = []

  if (desde || hasta) {
    activos.push({ clave: 'periodo', etiqueta: etiquetaPeriodo(desde, hasta), quitar: { desde: '', hasta: '' } })
  }
  if (estado !== 'Todos') {
    const { etiqueta } = ESTADOS_REPORTE.find((e) => e.valor === estado) ?? { etiqueta: estado }
    activos.push({ clave: 'estado', etiqueta, quitar: { estado: 'Todos' } })
  }
  if (categoria !== 'Todas') {
    activos.push({ clave: 'categoria', etiqueta: categoria, quitar: { categoria: 'Todas' } })
  }

  return activos
}