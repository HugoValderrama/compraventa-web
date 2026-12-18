import type { EstadoPedido, Pedido } from '@/types';
import { totalPedido } from '@/utils/pedidos';

export const estaPagado = (p: Pedido) => p.pagado !== false;
export const puedeCancelar = (p: Pedido) => (p.estado === 'Recibido' || p.estado === 'En preparación') && !p.cancelacionSolicitada;

export const textoAccion = (siguiente: EstadoPedido) => (siguiente === 'En preparación' ? 'Pasar a En preparación' : `Marcar como ${siguiente}`);

export const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// 'Calle 1, Depto 2, Valdivia, Región de Los Ríos' -> 'Valdivia'
export function comunaDe(direccion?: string) {
  const partes = (direccion ?? '').split(',').map((t) => t.trim()).filter(Boolean);
  if (!partes.length) return '';
  return partes.length > 2 ? partes[partes.length - 2] : partes[partes.length - 1];
}

export function entregaCorta(p: Pedido) {
  if (p.despacho.tipo === 'retiro') return 'Retiro en taller';
  const comuna = comunaDe(p.despacho.direccion);
  return comuna ? `Envío a ${comuna}` : 'Envío a domicilio';
}

export const resumenItems = (p: Pedido) =>
  p.items
    .map((i) => {
      const variante = i.variante?.replace(/^Tamaño\s+/, '');
      return `${i.cantidad} × ${i.nombre}${variante ? ` · ${variante}` : ''}`;
    })
    .join(', ');

// CSV con BOM (para que Excel lea bien las tildes). Las celdas de texto que empiezan con = + - @ se neutralizan.
const celda = (valor: string | number) => {
  let t = String(valor);
  if (typeof valor === 'string' && /^[=+\-@]/.test(t)) t = `'${t}`;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export function armarCsv(pedidos: Pedido[]) {
  const filas: (string | number)[][] = [
    ['Pedido', 'Cliente', 'Fecha', 'Estado', 'Total'],
    ...pedidos.map((p) => [p.id, p.cliente, p.fecha.replace('T', ' ').slice(0, 16), p.estado, totalPedido(p)]),
  ];
  return '\uFEFF' + filas.map((f) => f.map(celda).join(',')).join('\r\n');
}
