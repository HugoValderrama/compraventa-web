import type { Despacho, EstadoPedido, Pedido } from '@/types';
let pedidos: Pedido[] = [
  { id: 1001, fecha: '2026-12-10', cliente: 'Cliente Demo', tienda: 'Taller Tierra', estado: 'Recibido', envio: 3000, medioPago: 'Tarjeta',
    items: [{ productoId: 1, nombre: 'Florero Gres Silvestre', cantidad: 1, precio: 19990 }],
    despacho: { tipo: 'despacho', direccion: 'Calle Ejemplo 123, Osorno', fechaEstimada: '2026-12-18' } },
  { id: 1002, fecha: '2026-12-01', cliente: 'Cliente Demo', tienda: 'Colmenares del Lago', estado: 'Entregado', envio: 0, medioPago: 'Transferencia',
    items: [{ productoId: 2, nombre: 'Miel de ulmo 500 g', cantidad: 2, precio: 6990 }], despacho: { tipo: 'retiro' } },
  { id: 1003, fecha: '2026-12-12', cliente: 'Cliente Demo', tienda: 'Tejidos Luna', estado: 'En preparación', envio: 4000, medioPago: 'Transferencia',
    items: [
      { productoId: 3, nombre: 'Manta de lana', variante: 'Color natural', cantidad: 1, precio: 45000 },
      { productoId: 4, nombre: 'Cojín tejido', variante: 'Gris', cantidad: 2, precio: 12000 },
    ], despacho: { tipo: 'despacho', direccion: 'Los Notros 1250, Puerto Montt', fechaEstimada: '2026-12-20' } },
  { id: 1004, fecha: '2026-12-05', cliente: 'Cliente Demo', tienda: 'Taller Tierra', estado: 'Enviado', envio: 3500, medioPago: 'Tarjeta',
    items: [{ productoId: 5, nombre: 'Taza de gres natural', variante: 'Color natural', cantidad: 2, precio: 15490 }],
    despacho: { tipo: 'despacho', direccion: 'Av. Providencia 1208, Santiago', empresa: 'Chilexpress', seguimiento: 'CHX-558120',
      fechaEstimada: '2026-12-19', ultimaActualizacion: '2026-12-16T14:30:00', ubicacionActual: 'Centro de distribución - Santiago' } },
  { id: 1005, fecha: '2026-11-28', cliente: 'Cliente Demo', tienda: 'Cerámica del Sur', estado: 'Entregado', envio: 4500, medioPago: 'Tarjeta',
    items: [{ productoId: 6, nombre: 'Set de tazas', variante: 'Pack x2', cantidad: 1, precio: 21000 }],
    despacho: { tipo: 'despacho', direccion: 'Calle Blanco 55, Castro', empresa: 'Starken', seguimiento: 'STK-872110',
      fechaEstimada: '2026-12-03', ultimaActualizacion: '2026-12-02T15:45:00', ubicacionActual: 'Entregado al cliente' } },
];
// TODO: conectar API en todas las funciones
export const getPurchases = async (estado?: EstadoPedido) => pedidos.filter((p) => !estado || p.estado === estado); // GET /api/orders/mine
export const getReceivedOrders = getPurchases; // GET /api/orders/received
export const getAllOrders = getPurchases; // GET /api/admin/orders
export const getOrder = async (id: number) => pedidos.find((p) => p.id === id); // GET /api/orders/:id
export async function createOrder(datos: Omit<Pedido, 'id'>) { // POST /api/orders
  const nuevo = { ...datos, id: Date.now() };
  pedidos = [nuevo, ...pedidos];
  return nuevo;
}
export async function updateOrderStatus(id: number, estado: EstadoPedido, despacho?: Despacho) { // PATCH /api/orders/:id/status
  pedidos = pedidos.map((p) => (p.id === id ? { ...p, estado, despacho: despacho ?? p.despacho } : p));
}
