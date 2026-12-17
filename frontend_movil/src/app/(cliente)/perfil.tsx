import { router } from 'expo-router';
import { View } from 'react-native';
import { Boton } from '@/components/base';
import { PantallaProvisional } from '@/components/pantalla-provisional';
import { colores, espacio } from '@/constants/tema';
import { inicio, useApp } from '@/context/app';

export default function Perfil() {
  const { usuario, modo, cambiarModo, cerrarSesion } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <PantallaProvisional titulo="Mi perfil" enlaces={[['Mis compras', '/compras'], ['Mis direcciones', '/direcciones'], ['Mis cotizaciones', '/cotizaciones']]} />
      <View style={{ padding: espacio.l, gap: espacio.m }}>
        {usuario?.roles.filter((r) => r !== modo).map((r) => (
          <Boton key={r} texto={`Cambiar a modo ${r}`} onPress={() => { cambiarModo(r); router.replace(inicio[r]); }} />
        ))}
        <Boton texto="Cerrar sesión" secundario onPress={() => { cerrarSesion(); router.replace('/login'); }} />
      </View>
    </View>
  );
}
