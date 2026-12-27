import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { pesos } from '@/utils/formato';

export type Publicacion = { id: number; nombre: string; precio: number; tiendaNombre?: string };

export const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  lista: { padding: espacio.l, gap: espacio.m },
  titulo: { fontSize: 18, fontWeight: '700', color: colores.texto },
  seccion: { fontSize: 18, fontWeight: '700', color: colores.blanco },
  precio: { fontSize: 17, fontWeight: '700', color: colores.primario },
  gris: { color: colores.textoSecundario },
});

export const cabecera = (title: string) => ({
  headerShown: true, title, headerStyle: { backgroundColor: colores.fondo }, headerTintColor: colores.blanco,
});

export function Estado({ error, recargar }: { error: string; recargar: () => void }) {
  if (!error) return <ActivityIndicator color={colores.primario} style={{ margin: 32 }} />;
  return <Tarjeta><Text>{error}</Text><Boton texto="Reintentar" onPress={recargar} /></Tarjeta>;
}

export function Ficha({ tipo, p }: { tipo: 'producto' | 'servicio'; p: Publicacion }) {
  return (
    <Tarjeta>
      <Text style={estilos.titulo}>{p.nombre}</Text>
      {!!p.tiendaNombre && <Text style={estilos.gris}>{p.tiendaNombre}</Text>}
      <Text style={estilos.precio}>{pesos(p.precio)}</Text>
      <Boton texto={tipo === 'producto' ? 'Ver producto' : 'Ver servicio'}
        onPress={() => router.push({ pathname: `/${tipo}/[id]`, params: { id: String(p.id) } })} />
    </Tarjeta>
  );
}
