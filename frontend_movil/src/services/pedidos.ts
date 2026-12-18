import type { Despacho, EstadoPedido, Pedido } from '@/types';
import { siguienteEstado } from '@/utils/pedidos';

// Tienda del emprendedor de prueba: sus ventas son las de "Pedidos recibidos".
export const TIENDA_DEMO = 'Taller Tierra';
const esperar = (ms = 350) => new Promise((r) => setTimeout(r, ms));

let pedidos: Pedido[] = [
  { id: 1001, fecha: '2026-12-10', cliente: 'Cliente Demo', tienda: 'Taller Tierra', estado: 'Recibido', envio: 3000, medioPago: 'Tarjeta',
    items: [{ productoId: 1, nombre: 'Florero Gres Silvestre', cantidad: 1, precio: 19990 }],
    despacho: { tipo: 'despacho', direccion: 'Calle Ejemplo 123, Osorno, Región de Los Lagos', fechaEstimada: '2026-12-18' } },
  { id: 1002, fecha: '2026-12-01', cliente: 'Cliente Demo', tienda: 'Colmenares del Lago', estado: 'Entregado', envio: 0, medioPago: 'Transferencia',
    items: [{ productoId: 2, nombre: 'Miel de ulmo 500 g', cantidad: 2, precio: 6990 }], despacho: { tipo: 'retiro' } },
  { id: 1003, fecha: '2026-12-12', cliente: 'Cliente Demo', tienda: 'Tejidos Luna', estado: 'En preparación', envio: 4000, medioPago: 'Transferencia',
    items: [
      { productoId: 3, nombre: 'Manta de lana', variante: 'Color natural', cantidad: 1, precio: 45000 },
      { productoId: 4, nombre: 'Cojín tejido', variante: 'Gris', cantidad: 2, precio: 12000 },
    ], despacho: { tipo: 'despacho', direccion: 'Los Notros 1250, Puerto Montt, Región de Los Lagos', fechaEstimada: '2026-12-20' } },
  { id: 1004, fecha: '2026-12-05', cliente: 'Cliente Demo', tienda: 'Taller Tierra', estado: 'Enviado', envio: 3500, medioPago: 'Tarjeta',
    items: [{ productoId: 5, nombre: 'Taza de gres natural', variante: 'Color natural', cantidad: 2, precio: 15490 }],
    despacho: { tipo: 'despacho', direccion: 'Av. Providencia 1208, Santiago, Región Metropolitana', empresa: 'Chilexpress', seguimiento: 'CHX-558120',
      fechaEstimada: '2026-12-19', ultimaActualizacion: '2026-12-16T14:30:00', ubicacionActual: 'Centro de distribución - Santiago' } },
  { id: 1005, fecha: '2026-11-28', cliente: 'Cliente Demo', tienda: 'Cerámica del Sur', estado: 'Entregado', envio: 4500, medioPago: 'Tarjeta',
    items: [{ productoId: 6, nombre: 'Set de tazas', variante: 'Pack x2', cantidad: 1, precio: 21000 }],
    despacho: { tipo: 'despacho', direccion: 'Calle Blanco 55, Castro, Región de Los Lagos', empresa: 'Starken', seguimiento: 'STK-872110',
      fechaEstimada: '2026-12-03', ultimaActualizacion: '2026-12-02T15:45:00', ubicacionActual: 'Entregado al cliente' } },

  // Ventas de otros clientes a Taller Tierra (solo se ven en "Pedidos recibidos")
  { id: 1048, fecha: '2026-12-15T14:20:00', cliente: 'Camila Rojas', telefonoCliente: '+56 9 7842 1630', tienda: TIENDA_DEMO, estado: 'Recibido', envio: 3500,
    medioPago: 'Tarjeta', pagado: true, soloVendedor: true, notaCliente: 'Por favor, proteger bien el florero.',
    items: [{ productoId: 1, nombre: 'Florero Gres Silvestre', variante: 'Tamaño M', sku: 'TT-FGS-M', cantidad: 1, precio: 19990 }],
    despacho: { tipo: 'despacho', direccion: 'Av. Alemania 640, depto. 302, Valdivia, Región de Los Ríos', fechaEstimada: '2026-12-19' } },
  { id: 1047, fecha: '2026-12-15T11:05:00', cliente: 'Diego Soto', telefonoCliente: '+56 9 6123 4455', tienda: TIENDA_DEMO, estado: 'En preparación', envio: 0,
    medioPago: 'Transferencia', pagado: true, soloVendedor: true,
    items: [{ productoId: 1, nombre: 'Florero Gres Silvestre', variante: 'Tamaño M', sku: 'TT-FGS-M', cantidad: 2, precio: 19990 }],
    despacho: { tipo: 'retiro', direccion: 'Retiro en taller · Taller Tierra', fechaEstimada: '2026-12-19' } },
  { id: 1046, fecha: '2026-12-14T16:40:00', cliente: 'Ana Muñoz', telefonoCliente: '+56 9 5544 3322', tienda: TIENDA_DEMO, estado: 'Enviado', envio: 3500,
    medioPago: 'Tarjeta', pagado: true, soloVendedor: true,
    items: [{ productoId: 5, nombre: 'Taza de gres natural', variante: 'Color natural', sku: 'TT-TGN-NAT', cantidad: 1, precio: 15490 }],
    despacho: { tipo: 'despacho', direccion: 'Av. Providencia 1208, depto. 45, Santiago, Región Metropolitana', empresa: 'Chilexpress', seguimiento: 'CHX-558201',
      fechaEstimada: '2026-12-19', ultimaActualizacion: '2026-12-15T09:10:00', ubicacionActual: 'Centro de distribución Santiago' } },
  { id: 1043, fecha: '2026-12-10T09:30:00', cliente: 'Matías Contreras', telefonoCliente: '+56 9 7001 2288', tienda: TIENDA_DEMO, estado: 'Entregado', envio: 4500,
    medioPago: 'Tarjeta', pagado: true, soloVendedor: true,
    items: [{ productoId: 6, nombre: 'Set de tazas', variante: 'Pack x2', sku: 'TT-ST-2', cantidad: 2, precio: 21000 }],
    despacho: { tipo: 'despacho', direccion: 'Calle Blanco 55, Castro, Región de Los Lagos', empresa: 'Starken', seguimiento: 'STK-872110',
      fechaEstimada: '2026-12-14', ultimaActualizacion: '2026-12-13T15:45:00', ubicacionActual: 'Entregado al cliente' } },
  { id: 1042, fecha: '2026-12-08T13:00:00', cliente: 'Fernanda Lagos', telefonoCliente: '+56 9 6677 1409', tienda: TIENDA_DEMO, estado: 'Entregado', envio: 3500,
    medioPago: 'Tarjeta', pagado: true, soloVendedor: true,
    items: [{ productoId: 7, nombre: 'Maceta mediana', variante: 'Tamaño M', sku: 'TT-MM-M', cantidad: 3, precio: 8990 }],
    despacho: { tipo: 'despacho', direccion: 'Camino Real 88, Frutillar, Región de Los Lagos', empresa: 'Chilexpress', seguimiento: 'CHX-540077',
      fechaEstimada: '2026-12-12', ultimaActualizacion: '2026-12-11T11:20:00', ubicacionActual: 'Entregado al cliente' } },
];

// TODO: conectar API en todas las funciones
export const getPurchases = async (estado?: EstadoPedido) => pedidos.filter((p) => !p.soloVendedor && (!estado || p.estado === estado)); // GET /api/orders/mine
export async function getReceivedOrders(estado?: EstadoPedido) { // GET /api/orders/received
  await esperar();
  return pedidos.filter((p) => p.tienda === TIENDA_DEMO && (!estado || p.estado === estado));
}
export const getAllOrders = async (estado?: EstadoPedido) => pedidos.filter((p) => !estado || p.estado === estado); // GET /api/admin/orders
export const getOrder = async (id: number) => pedidos.find((p) => p.id === id); // GET /api/orders/:id
// Pedido recibido por el emprendedor; undefined si no es de sus productos (la API responderá 404).
export async function getReceivedOrder(id: number) { // GET /api/orders/:id
  await esperar();
  return pedidos.find((p) => p.id === id && p.tienda === TIENDA_DEMO);
}
export async function createOrder(datos: Omit<Pedido, 'id'>) { // POST /api/orders
  const nuevo = { ...datos, id: Date.now() };
  pedidos = [nuevo, ...pedidos];
  return nuevo;
}
// Solo avanza al siguiente estado (o cancela). Con el mismo estado, solo actualiza los datos de despacho.
export async function updateOrderStatus(id: number, estado: EstadoPedido, despacho?: Despacho) { // PATCH /api/orders/:id/status
  await esperar();
  const actual = pedidos.find((p) => p.id === id);
  if (!actual) throw new Error('Pedido no encontrado.');
  if (estado !== actual.estado && estado !== 'Cancelado' && estado !== siguienteEstado(actual.estado)) {
    throw new Error('Este cambio de estado no está permitido.');
  }
  const nuevo: Pedido = { ...actual, estado, despacho: despacho ?? actual.despacho };
  pedidos = pedidos.map((p) => (p.id === id ? nuevo : p));
  return nuevo;
}
export async function requestOrderCancellation(id: number, motivo: string) { // POST /api/orders/:id/cancel-request
  await esperar();
  const actual = pedidos.find((p) => p.id === id);
  if (!actual) throw new Error('Pedido no encontrado.');
  if (actual.estado === 'Enviado' || actual.estado === 'Entregado') throw new Error('Un pedido enviado no se puede cancelar.');
  const nuevo: Pedido = { ...actual, cancelacionSolicitada: true, motivoCancelacion: motivo };
  pedidos = pedidos.map((p) => (p.id === id ? nuevo : p));
  return nuevo;
}
