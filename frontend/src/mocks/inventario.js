import { apiFetch } from '../services/api'; // ajusta la ruta si tu api.js está en otra carpeta
import { MAX_STOCK } from '../utils/inventario';

// GET /api/me/inventory
// Una fila por variante de MIS productos: { varianteId, productoId, productoNombre, foto,
// categoria, etiqueta, tipoVariante, sku, stock, activo }
export const getInventory = () => apiFetch('/me/inventory');

// PATCH /api/variants/:id/stock   cuerpo: { stock }
// :id es el varianteId que entrega getInventory (el id de la variante en la base de datos).
export async function updateVariantStock(varianteId, stock) {
  if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) {
    throw Object.assign(
      new Error(`El stock debe ser un entero entre 0 y ${MAX_STOCK.toLocaleString('es-CL')}.`),
      { codigo: 400, campo: 'stock' }
    );
  }
  return apiFetch(`/variants/${varianteId}/stock`, {
    method: 'PATCH',
    body: JSON.stringify({ stock }),
  });
}