import type { Pedido } from '@/types';

// Los precios de los ítems ya incluyen IVA (19%): neto = subtotal / 1,19.
export function resumenCompra(p: Pedido) {
  const subtotal = p.items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const neto = Math.round(subtotal / 1.19);
  return { subtotal, neto, iva: subtotal - neto, envio: p.envio, total: subtotal + p.envio };
}

// "Ver seguimiento" solo si hubo despacho y el pedido ya salió.
export const tieneSeguimiento = (p: Pedido) =>
  p.despacho.tipo === 'despacho' && (p.estado === 'Enviado' || p.estado === 'Entregado');
