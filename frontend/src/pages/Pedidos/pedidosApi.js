import { apiFetch } from '../../services/api'

const ESTADOS = {
  recibido: 'Recibido',
  'en preparación': 'En preparación',
  enviado: 'Enviado',
  despachado: 'Enviado',
  entregado: 'Entregado',
}

function adaptar(p) {
  const estado = p.estadoPedido ?? ''
  return {
    id: String(p.idventa),
    fecha: p.fechaventa,
    estado: p.estadopago === 'Cancelada' ? 'Cancelada' : ESTADOS[estado.toLowerCase()] ?? estado,
    cliente: { nombre: p.clienteNombre },
    items: [],
    total: p.totalAPagar,
    pagado: /^pagad/i.test(p.estadopago ?? ''),
    transporte: p.transporte,
  }
}

export async function listarPedidos() {
  const todos = []
  for (let pagina = 1; ; pagina++) {
    const r = await apiFetch(`/pedidos?pagina=${pagina}&tamano=100`)
    todos.push(...r.items)
    if (r.items.length === 0 || todos.length >= r.total) break
  }
  return todos.map(adaptar)
}

const put = (ruta, body) => apiFetch(ruta, { method: 'PUT', body })

async function adaptarDetalle(d) {
  const lista = await listarPedidos()
  const resumen = lista.find((p) => p.id === String(d.idVenta))
  const nombre = resumen?.cliente.nombre ?? 'Cliente'
  const des = d.despacho
  const estado = d.estadoPedido ?? ''
  return {
    id: String(d.idVenta),
    fecha: d.fecha,
    estado: d.estadoPago === 'Cancelada' ? 'Cancelada' : ESTADOS[estado.toLowerCase()] ?? estado,
    cliente: { nombre, telefono: 'sin teléfono' },
    items: d.lineas.map((l) => ({
      id: `${l.tipo}-${l.itemId}-${l.variante ?? ''}`,
      nombre: l.nombre,
      imagen: '',
      cantidad: l.cantidad,
      precioUnitario: l.precioUnitario,
      variante: l.variante,
      sku: String(l.itemId),
    })),
    valorNeto: d.totalSinIva,
    iva: d.iva,
    total: d.totalAPagar,
    envio: d.costoEnvio,
    pagado: /^pagad/i.test(d.estadoPago),
    medioPago: d.pago.nombre,
    tipoEntrega: des ? 'Despacho a domicilio' : 'Sin despacho',
    direccionEntrega: { nombre, telefono: 'sin teléfono', direccion: des?.direccion ?? 'Sin despacho' },
    notaCliente: '',
    despacho: {
      empresaTransporte: des?.empresaTransporte ?? null,
      numeroSeguimiento: des ? String(des.idSeguimiento) : null,
      fechaEstimada: null,
      ultimaActualizacion: des?.fechaLlegada ?? des?.fechaSalida ?? null,
      ubicacionActual: null,
    },
  }
}

export async function obtenerPedido(id) {
  return adaptarDetalle(await apiFetch(`/pedidos/${id}`))
}

export async function comenzarPreparacion(id) {
  return adaptarDetalle(await put(`/pedidos/${id}/estado`, { estado: 'En Preparación' }))
}

export async function marcarEnviado(id, { empresaTransporte }) {
  const transportes = await apiFetch('/pedidos/transportes')
  const t = transportes.find((x) => x.rut === empresaTransporte || x.razonSocial === empresaTransporte)
  if (!t) throw new Error('Empresa de transporte no válida.')
  await put(`/pedidos/${id}/despacho`, { empresaTransporteId: t.rut })
  return adaptarDetalle(await put(`/pedidos/${id}/estado`, { estado: 'Despachado' }))
}

export async function solicitarCancelacion() {
  throw new Error('La cancelación la gestiona el administrador.')
}
