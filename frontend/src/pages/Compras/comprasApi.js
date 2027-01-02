import { apiFetch } from '../../services/api'
import { ESTADOS_COMPRA } from '../../mocks/compras'

export { ESTADOS_COMPRA }

function adaptar(d) {
  return {
    id: String(d.idVenta),
    fecha: d.fecha,
    // Una venta cancelada sigue llegando como "Recibido" en estadoPedido
    estado: d.estadoPago === 'Cancelada' ? 'Cancelada' : d.estadoPedido,
    vendedor: 'un emprendedor',
    items: d.lineas.map((l, i) => ({
      id: `${l.tipo}-${l.itemId}-${i}`,
      productoId: /producto/i.test(l.tipo) ? l.itemId : null,
      nombre: l.nombre,
      variante: l.variante ?? '',
      imagen: '',
      cantidad: l.cantidad,
      precioUnitario: l.precioUnitario,
    })),
    valorNeto: d.totalSinIva,
    iva: d.iva,
    envio: d.costoEnvio,
    total: d.totalAPagar,
    medioPago: d.pago?.tipo ?? '',
    direccionEntrega: { nombre: '', telefono: '', direccion: d.despacho?.direccion ?? 'Sin despacho' },
    despacho: {
      empresaTransporte: d.despacho?.empresaTransporte ?? null,
      numeroSeguimiento: d.despacho?.idSeguimiento ?? null,
      fechaEstimada: d.despacho?.fechaLlegada ?? null,
      ultimaActualizacion: d.despacho?.fechaSalida ?? null,
      ubicacionActual: null,
    },
  }
}

export async function obtenerCompra(id) {
  try {
    return adaptar(await apiFetch(`/compras/${id}`))
  } catch (e) {
    if (e.codigo === 404) return null
    throw e
  }
}

export async function listarCompras() {
  const filas = []
  for (let pagina = 1; ; pagina++) {
    const r = await apiFetch(`/compras?pagina=${pagina}&tamano=100`)
    filas.push(...r.items)
    if (r.items.length === 0 || filas.length >= r.total) break
  }
  // La lista no trae los productos: se pide el detalle de cada compra
  return Promise.all(filas.map((f) => obtenerCompra(f.idventa)))
}
