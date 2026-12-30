import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Tarjeta } from '@/components/base';
import { Estado, estilos as e } from '@/components/publicaciones-ui';
import { colores } from '@/constants/tema';
import { usarDatos } from '@/hooks/usar-datos';

const PESTANAS = ['Alertas', 'Reportes', 'Tickets'] as const;

export default function Moderacion() {
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]>('Alertas');
  const { datos, error, recargar } = usarDatos<any>('/api/admin/dashboard/calidad', true);
  const pendientes = (datos?.data ?? datos)?.sinResponder48h;
  // El backend entrega primero las preguntas y luego los mensajes.
  const [preguntas, mensajes] = Object.values(pendientes ?? {}) as number[];

  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.lista}>
      <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 10, backgroundColor: colores.blanco }}>
        {PESTANAS.map((p) => (
          <Pressable key={p} accessibilityRole="tab" accessibilityState={{ selected: pestana === p }} onPress={() => setPestana(p)}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10,
              backgroundColor: pestana === p ? colores.primario : colores.blanco }}>
            <Text style={{ fontWeight: '700', color: pestana === p ? colores.blanco : colores.primario }}>{p}</Text>
          </Pressable>
        ))}
      </View>
      {pestana !== 'Alertas' ? (
        <Tarjeta>
          <Text style={e.titulo}>En construcción</Text>
          <Text style={e.gris}>Disculpe las molestias.</Text>
        </Tarjeta>
      ) : !pendientes || error ? <Estado error={error} recargar={recargar} /> : (
        <>
          <Text style={{ color: colores.blanco }}>Preguntas y mensajes con más de 48 horas sin respuesta.</Text>
          {([['Preguntas pendientes', preguntas], ['Mensajes sin respuesta', mensajes]] as const).map(([titulo, total]) => (
            <Tarjeta key={titulo}>
              <Text style={{ color: '#C62828', fontWeight: '700' }}>● {titulo}</Text>
              <Text style={e.titulo}>{total ?? 0}</Text>
            </Tarjeta>
          ))}
        </>
      )}
    </ScrollView>
  );
}