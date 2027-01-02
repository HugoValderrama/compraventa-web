import type { Pedido } from '@/types';
import { fechaCorta } from '@/utils/fecha-corta';
import { pesos } from '@/utils/formato';
import { resumenCompra } from '@/utils/resumen-compra';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// HTML simple para expo-print. TODO: getReceiptPdf(id) -> GET /api/orders/:id/receipt
export function htmlBoleta(p: Pedido) {
  const r = resumenCompra(p);
  const filas = p.items
    .map((i) => `<tr><td>${esc(i.nombre)}${i.variante ? `<br><small>${esc(i.variante)}</small>` : ''}</td><td class="n">${i.cantidad}</td><td class="n">${pesos(i.precio)}</td><td class="n">${pesos(i.precio * i.cantidad)}</td></tr>`)
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{font-family:Helvetica,Arial,sans-serif;color:#1E1E1E;padding:24px}
h1{font-size:22px;margin:0 0 4px} p{margin:2px 0;color:#555}
table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #DDE1E6;font-size:14px}
.n{text-align:right} small{color:#707070}
.tot td{border:none;padding:4px 6px} .grande td{font-size:18px;font-weight:bold}
</style></head><body>
<h1>Boleta de compra #${p.id}</h1>
<p>Laguito Libre · ${esc(p.tienda)}</p>
<p>Fecha: ${fechaCorta(p.fecha)} · Estado: ${esc(p.estado)}</p>
<table><tr><th>Producto</th><th class="n">Cant.</th><th class="n">Unitario</th><th class="n">Total</th></tr>${filas}</table>
<table class="tot">
<tr><td>Valor neto</td><td class="n">${pesos(r.neto)}</td></tr>
<tr><td>IVA (19%)</td><td class="n">${pesos(r.iva)}</td></tr>
${r.descuento > 0 ? `<tr><td>Descuento</td><td class="n">-${pesos(r.descuento)}</td></tr>` : ''}
${r.rebaja - r.descuento > 1 ? '<tr><td colspan="2"><small>Incluye un descuento aplicado a la venta.</small></td></tr>' : ''}
<tr><td>Envío</td><td class="n">${pesos(r.envio)}</td></tr>
<tr class="grande"><td>Total</td><td class="n">${pesos(r.total)}</td></tr>
<tr><td>Medio de pago</td><td class="n">${esc(p.medioPago ?? 'No informado')}</td></tr>
</table></body></html>`;
}
