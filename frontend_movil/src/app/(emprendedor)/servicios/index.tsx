import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { Estado, estilos as e } from '@/components/publicaciones-ui';
import { colores, espacio, radio } from '@/constants/tema';
import { usarDatos } from '@/hooks/usar-datos';
import { api } from '@/services/api';
import { pesos } from '@/utils/formato';

type Servicio = {
  id: number; nombre: string; precio: number; unidadCobro: string; modalidad: string; cupos: number;
  foto: string; estado: 'Activo' | 'Pausado';
};
const FILTROS = [['Todos', ''], ['Activos', 'Activo'], ['Pausados', 'Pausado']] as const;

export default function MisServicios() {
  const { datos, error, recargar } = usarDatos<Servicio[]>('/api/me/servicios', true);
  const [filtro, setFiltro] = useState<'' | Servicio['estado']>('');
  const [aviso, setAviso] = useState('');
  const delEstado = (estado: string) => (datos ?? []).filter((s) => !estado || s.estado === estado);

  const cambiarEstado = async (s: Servicio) => {
    setAviso('');
    try {
      await api(`/api/servicios/${s.id}/estado`, { metodo: 'PATCH', cuerpo: { estado: s.estado === 'Activo' ? 'Pausado' : 'Activo' } });
      recargar();
    } catch (err: any) { setAviso(err.message); }
  };

  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.lista}>
      <Boton texto="+ Crear servicio" onPress={() => router.push('/servicios/nuevo')} />
      <View style={x.filtros}>
        {FILTROS.map(([texto, valor]) => (
          <Pressable key={texto} accessibilityRole="tab" accessibilityState={{ selected: filtro === valor }}
            onPress={() => setFiltro(valor)} style={[x.filtro, filtro === valor && x.activo]}>
            <Text style={{ color: filtro === valor ? colores.blanco : colores.primario, fontWeight: '700' }}>
              {texto} ({delEstado(valor).length})
            </Text>
          </Pressable>
        ))}
      </View>
      {!!aviso && <Text style={e.seccion}>{aviso}</Text>}
      {!datos || error ? <Estado error={error} recargar={recargar} /> : !delEstado(filtro).length ? (
        <Text style={e.seccion}>No hay servicios aquí.</Text>
      ) : delEstado(filtro).map((s) => (
        <Tarjeta key={s.id}>
          <View style={x.fila}>
            {s.foto ? <Image source={{ uri: s.foto }} style={x.imagen} /> : (
              <View style={x.imagen}><Ionicons name="image-outline" size={24} color={colores.textoSecundario} /></View>
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={x.nombre}>{s.nombre}</Text>
              <Text style={e.gris}>{s.estado} · {s.modalidad} · {s.cupos} cupos</Text>
              <Text style={e.precio}>{pesos(s.precio)} / {s.unidadCobro}</Text>
            </View>
          </View>
          <View style={x.fila}>
            <View style={{ flex: 1 }}>
              <Boton secundario texto="Editar" onPress={() => router.push({ pathname: '/servicios/[id]/editar', params: { id: String(s.id) } })} />
            </View>
            <View style={{ flex: 1 }}>
              <Boton secundario texto={s.estado === 'Activo' ? 'Pausar' : 'Activar'} onPress={() => cambiarEstado(s)} />
            </View>
          </View>
        </Tarjeta>
      ))}
    </ScrollView>
  );
}

const x = StyleSheet.create({
  filtros: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radio, backgroundColor: colores.blanco },
  filtro: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radio },
  activo: { backgroundColor: colores.primario },
  fila: { flexDirection: 'row', gap: espacio.m },
  imagen: { width: 64, height: 64, borderRadius: radio, backgroundColor: colores.borde, alignItems: 'center', justifyContent: 'center' },
  nombre: { fontSize: 15, fontWeight: '700', color: colores.texto },
});
