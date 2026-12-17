const pad = (n: number) => String(n).padStart(2, '0')

const clp = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
})

export const pesos = (valor: number) => clp.format(valor)

// Acepta 'aaaa-mm-dd' o un ISO completo. Devuelve dd-mm-aaaa.
export function formatearFecha(valor?: string) {
  if (!valor) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [a, m, d] = valor.split('-')
    return `${d}-${m}-${a}`
  }
  const f = new Date(valor)
  return `${pad(f.getDate())}-${pad(f.getMonth() + 1)}-${f.getFullYear()}`
}

export function formatearFechaHora(valor: string) {
  const f = new Date(valor)
  return `${formatearFecha(valor)} ${pad(f.getHours())}:${pad(f.getMinutes())}`
}

// Fecha local como 'aaaa-mm-dd' (formato del input type="date")
export function aISO(fecha: Date) {
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}`
}

export const hoyISO = () => aISO(new Date())

export function sumarDias(dias: number) {
  const f = new Date()
  f.setDate(f.getDate() + dias)
  return aISO(f)
}

export function precioServicio(servicio: { precio: number; unidadCobro?: string }) {
  const precio = pesos(servicio.precio)

  if (servicio.unidadCobro === 'persona') return `${precio} / persona`
  if (servicio.unidadCobro === 'hora') return `${precio} / hora`
  return `Desde ${precio}`
}