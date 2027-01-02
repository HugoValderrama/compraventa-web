export type Rol = 'cliente' | 'emprendedor' | 'admin';
export type Usuario = {
  id: number | string;
  nombre: string;
  roles: Rol[];
  run?: string;
  correo?: string;
  fechaNacimiento?: string;
  anioRegistro?: string | number;
  direccionActual?: string;
};
export type EstadoPedido = 'Recibido' | 'En preparación' | 'Enviado' | 'Entregado' | 'Cancelado';
export type ItemPedido = { productoId: number; nombre: string; variante?: string; sku?: string; cantidad: number; precio: number };
export type Despacho = { tipo: 'retiro' | 'despacho'; direccion?: string; empresa?: string; seguimiento?: string; fechaEstimada?: string; ultimaActualizacion?: string; ubicacionActual?: string };
export type Pedido = {
  id: number; fecha: string; cliente: string; tienda: string; estado: EstadoPedido; items: ItemPedido[]; despacho: Despacho; envio: number;
  medioPago?: string;
  montos?: { neto: number; iva: number; descuento: number; total: number }; // calculados por la API
  telefonoCliente?: string;
  notaCliente?: string;
  pagado?: boolean; // undefined se trata como pagado
  soloVendedor?: boolean; // venta de otro cliente: no aparece en "Mis compras"
  cancelacionSolicitada?: boolean;
  motivoCancelacion?: string;
};
export type Variante = { id: number; nombre: string; stock: number };
export type Producto = { id: number; nombre: string; precio: number; precioOferta?: number; variantes: Variante[] };
export type Direccion = { id: number; nombre: string; calle: string };
export type Notificacion = { id: number; tipo: string; titulo: string; detalle: string; fecha: string; leida: boolean; ruta: string };
