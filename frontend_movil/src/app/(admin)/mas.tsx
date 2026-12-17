import { router } from 'expo-router';
import { PantallaProvisional } from '@/components/pantalla-provisional';
import { Boton } from '@/components/base';
import { useApp } from '@/context/app';

export default function Mas() {
  const { cerrarSesion } = useApp();
  return (
    <>
      <PantallaProvisional titulo="Más" enlaces={[['Categorías', '/(admin)/categorias'], ['Devoluciones', '/(admin)/devoluciones'], ['Moderación', '/(admin)/moderacion'], ['Reportes', '/(admin)/reportes']]} />
      <Boton texto="Cerrar sesión" onPress={() => { cerrarSesion(); router.replace('/login'); }} />
    </>
  );
}
