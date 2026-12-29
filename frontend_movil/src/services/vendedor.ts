import { api } from './api';

export type Variante = { id: number; etiqueta: string; sku: string; stock: number };
export type Producto = {
  id: number; nombre: string; descripcion: string; categoria: string; precio: number; tipoVariante: string;
  variantes: Variante[]; fotos: string[]; caracteristicas: Record<string, string>;
  envio: { retiroEnTaller: boolean; despacho: boolean; costoEnvio: number; diasPreparacion: number };
  restriccionEdad: boolean; activo: boolean; oferta?: { precioOferta: number; estadoOferta: string } | null;
};
export const pesos = (n: number) => '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const demo = (id: number, nombre: string, precio: number, stock: number, talla: string, activo = true): Producto => ({
  id, nombre, precio, activo, descripcion: 'Producto de ejemplo', categoria: 'Otros', tipoVariante: 'Talla',
  variantes: [{ id, etiqueta: talla, sku: '', stock }], fotos: [], caracteristicas: {},
  envio: { retiroEnTaller: true, despacho: true, costoEnvio: 3000, diasPreparacion: 2 }, restriccionEdad: false,
});
export const productosDemo = [demo(1, 'Zapatillas Nike Air Force 1', 79990, 42, '38-43'), demo(2, 'Polera Nike Sportswear', 18990, 20, 'S-L'), demo(3, 'Balón Molten F5U5000', 22990, 0, '', false)];

export const misProductos = () => api<Producto[]>('/api/me/products');
export const obtenerProducto = (id: number | string) => api<Producto>(`/api/products/${id}`);
export function guardarProducto(p: Omit<Producto, 'id' | 'variantes' | 'oferta'> & { variantes: (Omit<Variante, 'id'> & { id?: number })[] }, id?: number) {
  const cuerpo = { ...p, variantes: p.variantes.map((v) => ({ ...v, id: v.id == null ? null : String(v.id) })) };
  return api(id ? `/api/products/${id}` : '/api/products', { metodo: id ? 'PUT' : 'POST', cuerpo });
}
