import { Pestanas } from '@/components/pestanas';

export default function Layout() {
  return (
    <Pestanas
      rol="emprendedor"
      visibles={[
        ['panel', 'Panel', 'speedometer-outline'],
        ['productos/index', 'Productos', 'cube-outline'],
        ['pedidos/index', 'Pedidos', 'receipt-outline'],
        ['mensajeria', 'Mensajes', 'chatbox-outline'],
        ['perfil', 'Perfil', 'person-outline'],
      ]}
      ocultas={[
        ['productos/nuevo', 'Nuevo producto'],
        ['productos/[id]/editar', 'Editar producto'],
        ['servicios/index', 'Mis servicios'],
        ['servicios/nuevo', 'Nuevo servicio'],
        ['servicios/[id]/editar', 'Editar servicio'],
        ['inventario', 'Inventario'],
        ['ofertas', 'Ofertas'],
        ['pedidos/[id]', 'Detalle de pedido'],
        ['cotizaciones-recibidas', 'Cotizaciones recibidas'],
        ['preguntas-pendientes', 'Preguntas pendientes'],
        ['calificaciones', 'Mis calificaciones'],
      ]}
    />
  );
}
