import type { Pedido } from '@/types';

// Los precios de los ítems ya incluyen IVA (19%): neto = subtotal / 1,19.
export function resumenCompra(p: Pedido) {
  const subtotal = p.items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  // Mandan los montos de la API; el cálculo local es solo para los datos de prueba.
  const neto = p.montos?.neto ?? Math.round(subtotal / 1.19);
  const iva = p.montos?.iva ?? subtotal - neto;
  const total = p.montos?.total ?? subtotal + p.envio;
  const descuento = p.montos?.descuento ?? 0;
  const rebaja = subtotal + p.envio - total; // incluye lo que un trigger rebaja del neto
  return { subtotal, neto, iva, descuento, rebaja, envio: p.envio, total };
}

// "Ver seguimiento" solo si hubo despacho y el pedido ya salió.
export const tieneSeguimiento = (p: Pedido) =>
  p.despacho.tipo === 'despacho' && (p.estado === 'Enviado' || p.estado === 'Entregado');
