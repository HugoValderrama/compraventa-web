export type ItemCarrito = {
  id: number;
  nombre: string;
  tienda: string;
  precio: number;
  cantidad: number;
  stock: number;
};

// Datos de prueba. TODO: conectar API (GET /api/cart)
export const itemsDePrueba: ItemCarrito[] = [
  { id: 1, nombre: 'Florero Gres Silvestre', tienda: 'Taller Tierra', precio: 19990, cantidad: 1, stock: 5 },
  { id: 2, nombre: 'Miel de ulmo 500 g', tienda: 'Colmenares del Lago', precio: 6990, cantidad: 1, stock: 10 },
];
