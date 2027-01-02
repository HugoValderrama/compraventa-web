import { api } from './api';

export type ItemCarrito = {
  id: number;
  nombre: string;
  tienda: string;
  precio: number;
  cantidad: number;
  stock: number;
};

// Datos de prueba. Solo se usan sin EXPO_PUBLIC_USAR_API=1.
export const itemsDePrueba: ItemCarrito[] = [
  { id: 1, nombre: 'Florero Gres Silvestre', tienda: 'Taller Tierra', precio: 19990, cantidad: 1, stock: 5 },
  { id: 2, nombre: 'Miel de ulmo 500 g', tienda: 'Colmenares del Lago', precio: 6990, cantidad: 1, stock: 10 },
];

const pedir = <T>(ruta: string, opciones?: Parameters<typeof api>[1]) =>
  api<any>(ruta, opciones).then((r) => (r?.data ?? r) as T);

export const listarCarrito = async (): Promise<ItemCarrito[]> =>
  (await pedir<any[]>('/api/carrito')).map((i) => ({ ...i, tienda: i.variante ?? '' }));
export const agregarAlCarrito = (productoId: number, cantidad = 1, varianteId?: number) =>
  pedir('/api/carrito', { metodo: 'POST', cuerpo: { productoId, varianteId, cantidad } });
export const cambiarCantidad = (id: number, cantidad: number) =>
  pedir(`/api/carrito/${id}`, { metodo: 'PUT', cuerpo: { cantidad } });
export const quitarDelCarrito = (id: number) => pedir(`/api/carrito/${id}`, { metodo: 'DELETE' });

export const costoEnvio = () => pedir<{ total: number }>('/api/checkout/costo-envio').then((r) => r.total);

export type Pago = {
  tipo: 'Efectivo' | 'Crédito' | 'Débito' | 'Transferencia';
  nombre: string;
  ultimosDigitos?: string;
  bin?: string;
  codigoTransferencia?: string;
};
export const comprar = (pago: Pago, direccionId: number) =>
  pedir<{ ventas: { idVenta: number; totalAPagar: number }[] }>('/api/checkout', {
    metodo: 'POST', cuerpo: { pago, direccionId },
  });
