import { api, USAR_API } from '@/services/api';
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
export const getPurchases = async (estado?: EstadoPedido): Promise<Pedido[]> =>
  USAR_API ? comprasApi(estado) : pedidos.filter((p) => !p.soloVendedor && (!estado || p.estado === estado));
export async function getReceivedOrders(estado?: EstadoPedido) { // GET /api/orders/received
  if (USAR_API) return recibidosApi(estado);
  await esperar();
  return pedidos.filter((p) => p.tienda === TIENDA_DEMO && (!estado || p.estado === estado));
}
export const getAllOrders = async (estado?: EstadoPedido) => pedidos.filter((p) => !estado || p.estado === estado); // GET /api/admin/orders
export const getOrder = async (id: number): Promise<Pedido | undefined> =>
  USAR_API ? aPedido(await pedir(`/api/compras/${id}`)) : pedidos.find((p) => p.id === id);
// Pedido recibido por el emprendedor; undefined si no es de sus productos (la API responderá 404).
export async function getReceivedOrder(id: number) { // GET /api/orders/:id
  if (USAR_API) return recibidoApi(id);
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
  if (USAR_API) return cambiarApi(id, estado, despacho);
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

// ---------- API ----------
const pedir = <T = any>(ruta: string, opciones?: Parameters<typeof api>[1]) =>
  api<any>(ruta, opciones).then((r) => (r?.data ?? r) as T);

function aEstado(texto: string, pago: string): EstadoPedido {
  const t = (texto ?? '').toLowerCase();
  if (pago === 'Cancelada') return 'Cancelado';
  if (t.includes('entregado')) return 'Entregado';
  if (t.includes('prepara')) return 'En preparación';
  if (/enviado|despachado|reparto|camino/.test(t)) return 'Enviado';
  return 'Recibido';
}

function aPedido(d: any, cliente = ''): Pedido {
  const x = d.despacho;
  const estado = aEstado(d.estadoPedido, d.estadoPago);
  return {
    id: d.idVenta, fecha: d.fecha, cliente, tienda: 'Emprendedor', estado, envio: d.costoEnvio,
    medioPago: d.pago?.tipo, pagado: d.estadoPago === 'Pagada',
    items: d.lineas.map((l: any) => ({ productoId: l.itemId, nombre: l.nombre, variante: l.variante ?? undefined, cantidad: l.cantidad, precio: l.precioUnitario })),
    despacho: x
      ? {
          tipo: 'despacho', direccion: x.direccion, empresa: x.empresaTransporte,
          seguimiento: estado === 'Enviado' || estado === 'Entregado' ? String(x.idSeguimiento) : undefined,
          ultimaActualizacion: x.fechaLlegada ?? x.fechaSalida ?? undefined,
        }
      : { tipo: 'retiro' },
  };
}

// El backend entrega las ventas por páginas: se recorren todas.
async function todasLasVentas(ruta: string): Promise<any[]> {
  const todas: any[] = [];
  for (let pagina = 1; ; pagina++) {
    const r = await pedir(`${ruta}?pagina=${pagina}&tamano=100`);
    todas.push(...r.items);
    if (!r.items.length || !(todas.length < r.total)) return todas;
  }
}

// Recorre todas las páginas del listado.
async function todasLasVentas(ruta: string) {
  const todas: any[] = [];
  for (let pagina = 1; ; pagina++) {
    const { items, total } = await pedir(`${ruta}?pagina=${pagina}&tamano=100`);
    todas.push(...items);
    if (!items.length || todas.length >= total) return todas;
  }
}

// Pide de a 10 para no lanzar cientos de solicitudes a la vez.
async function enGrupos<T, R>(lista: T[], fn: (x: T) => Promise<R>) {
  const resultado: R[] = [];
  for (let i = 0; i < lista.length; i += 10) {
    resultado.push(...(await Promise.all(lista.slice(i, i + 10).map(fn))));
  }
  return resultado;
}

// El listado no trae los productos, así que se pide el detalle de cada venta.
async function comprasApi(estado?: EstadoPedido) {
  const ventas = await todasLasVentas('/api/compras');
  const lista = await enGrupos(ventas, async (v) => aPedido(await pedir(`/api/compras/${v.idventa}`)));
  return lista.filter((p) => !estado || p.estado === estado);
}

async function recibidosApi(estado?: EstadoPedido) {
  const ventas = await todasLasVentas('/api/pedidos');
  const lista = await enGrupos(ventas, async (v) => aPedido(await pedir(`/api/pedidos/${v.idventa}`), v.clienteNombre));
  return lista.filter((p) => !estado || p.estado === estado);
}

async function recibidoApi(id: number) {
  const [detalle, ventas] = await Promise.all([pedir(`/api/pedidos/${id}`), todasLasVentas('/api/pedidos')]);
  return aPedido(detalle, ventas.find((v) => v.idventa === id)?.clienteNombre ?? 'Cliente');
}

async function cambiarApi(id: number, estado: EstadoPedido, despacho?: Despacho) {
  const actual = await pedir(`/api/pedidos/${id}`);
  const enviar = (nuevo: string) => pedir(`/api/pedidos/${id}/estado`, { metodo: 'PUT', cuerpo: { estado: nuevo } });
  const sinCambio = estado === aEstado(actual.estadoPedido, actual.estadoPago);

  if (despacho?.empresa && despacho.empresa !== actual.despacho?.empresaTransporte) {
    const transportes = await pedir<{ rut: string; razonSocial: string }[]>('/api/pedidos/transportes');
    const buscada = despacho.empresa.toLowerCase();
    const t = transportes.find((e) => e.razonSocial.toLowerCase().includes(buscada) || buscada.includes(e.razonSocial.toLowerCase()));
    if (!t) throw new Error(`Transportista no registrado. Disponibles: ${transportes.map((e) => e.razonSocial).join(', ')}`);
    await pedir(`/api/pedidos/${id}/despacho`, { metodo: 'PUT', cuerpo: { empresaTransporteId: t.rut } });
  }

  if (!sinCambio) {
    if (estado === 'En preparación') await enviar('En Preparación');
    else if (estado === 'Enviado') await enviar('Despachado');
    else if (estado === 'Entregado') {
      // El backend avanza de a un paso: Despachado -> En reparto -> Entregado.
      if (actual.despacho?.estado === 'Despachado') await enviar('En reparto');
      await enviar('Entregado');
    } else throw new Error('Este cambio de estado no está disponible.');
  }
  return recibidoApi(id);
}
