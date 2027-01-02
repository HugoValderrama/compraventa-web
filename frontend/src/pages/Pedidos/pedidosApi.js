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
