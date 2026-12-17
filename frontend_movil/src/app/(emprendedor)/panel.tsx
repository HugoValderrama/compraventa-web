import { PantallaProvisional } from '@/components/pantalla-provisional';

export default function Pantalla() {
  return <PantallaProvisional titulo="Panel del emprendedor" enlaces={[['Nuevo producto', '/(emprendedor)/productos/nuevo'], ['Mis servicios', '/(emprendedor)/servicios'], ['Nuevo servicio', '/(emprendedor)/servicios/nuevo'], ['Inventario', '/(emprendedor)/inventario'], ['Ofertas', '/(emprendedor)/ofertas'], ['Cotizaciones recibidas', '/(emprendedor)/cotizaciones-recibidas'], ['Preguntas pendientes', '/(emprendedor)/preguntas-pendientes'], ['Mis calificaciones', '/(emprendedor)/calificaciones']]} />;
}
