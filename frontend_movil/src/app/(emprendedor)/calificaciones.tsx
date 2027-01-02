import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { C, Pantalla, Tarj, s } from '@/components/lg';
import { api, USAR_API } from '@/services/api';

type Datos = {
  total: number;
  promedio: number | null;
  estrellas: { estrellas: number; cantidad: number }[];
  items: { id: number; autor: string; puntuacion: number; comentario: string | null; fecha: string; publicacion: string; ventaId: number }[];
};

export default function Calificaciones() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    if (!USAR_API) return;
    setError('');
    api<Datos>('/api/emprendedor/calificaciones').then(setDatos).catch((e: any) => setError(e.message));
  }, []));

  if (!datos || error) {
    return (
      <Pantalla>
        <Tarj><Text style={s.detalle}>{error || (USAR_API ? 'Cargando…' : 'Sin datos en modo demo')}</Text></Tarj>
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Tarj>
        <Text style={{ fontSize: 32, fontWeight: '700', color: C.texto }}>
          {datos.promedio === null ? '—' : datos.promedio.toFixed(1).replace('.', ',')} / 5
        </Text>
        <Text style={{ fontSize: 13, color: C.gris }}>{datos.total} calificaciones de compras verificadas</Text>
        {datos.estrellas.map((f) => (
          <View key={f.estrellas} style={{ flexDirection: 'row', gap: 8 }}>
            <Text style={{ fontSize: 14, color: C.gris }}>{f.estrellas} estrellas</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: C.texto }}>{f.cantidad}</Text>
          </View>
        ))}
      </Tarj>
      {datos.items.map((r) => (
        <Tarj key={r.id}>
          <Text style={s.nombre}>{r.autor}</Text>
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.azul }}>{r.puntuacion}/5 · {r.fecha.slice(0, 10)}</Text>
          <Text style={s.detalle}>{r.publicacion} · #{r.ventaId}</Text>
          {r.comentario ? <Text style={{ fontSize: 14, color: C.texto }}>{r.comentario}</Text> : null}
        </Tarj>
      ))}
    </Pantalla>
  );
}
