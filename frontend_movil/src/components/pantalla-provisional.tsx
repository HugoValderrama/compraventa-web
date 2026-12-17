import { router, type Href } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { colores, espacio } from '@/constants/tema';

export function PantallaProvisional({ titulo, enlaces = [] }: { titulo: string; enlaces?: [string, Href][] }) {
  return (
    <ScrollView style={{ backgroundColor: colores.fondo }} contentContainerStyle={{ padding: espacio.l, gap: espacio.m }}>
      <Tarjeta>
        <Text style={{ fontSize: 18, fontWeight: '700' }}>{titulo}</Text>
        <Text style={{ color: colores.textoSecundario }}>En construcción</Text>
        {enlaces.map(([texto, ruta]) => (
          <Boton key={texto} texto={texto} secundario onPress={() => router.navigate(ruta)} />
        ))}
      </Tarjeta>
    </ScrollView>
  );
}
