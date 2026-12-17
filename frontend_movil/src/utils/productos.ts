import type { Producto } from '@/types';
export const STOCK_BAJO = 10;
export const precioVigente = (p: Producto) => p.precioOferta ?? p.precio;
export const stockTotal = (p: Producto) => p.variantes.reduce((s, v) => s + v.stock, 0);
export const esStockBajo = (p: Producto) => p.variantes.some((v) => v.stock < STOCK_BAJO);
