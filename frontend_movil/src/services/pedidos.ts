import type { Despacho, EstadoPedido, Pedido } from '@/types';
let pedidos: Pedido[] = [
  { id: 1001, fecha: '2026-12-10', cliente: 'Cliente Demo', tienda: 'Taller Tierra', estado: 'Recibido', envio: 3000,
    items: [{ productoId: 1, nombre: 'Florero Gres Silvestre', cantidad: 1, precio: 19990 }], despacho: { tipo: 'despacho', direccion: 'Calle Ejemplo 123, Osorno' } },
  { id: 1002, fecha: '2026-12-01', cliente: 'Cliente Demo', tienda: 'Colmenares del Lago', estado: 'Entregado', envio: 0,
    items: [{ productoId: 2, nombre: 'Miel de ulmo 500 g', cantidad: 2, precio: 6990 }], despacho: { tipo: 'retiro' } },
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
