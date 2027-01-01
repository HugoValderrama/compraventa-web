import type { EstadoPedido, Pedido } from '@/types';
export const estados: EstadoPedido[] = ['Recibido', 'En preparación', 'Enviado', 'Entregado'];
export function siguienteEstado(actual: EstadoPedido): EstadoPedido | null {
  const i = estados.indexOf(actual);
  return i >= 0 && i < estados.length - 1 ? estados[i + 1] : null;
}
export const totalPedido = (p: Pedido) => p.montos?.total ?? p.items.reduce((s, i) => s + i.precio * i.cantidad, p.envio);
