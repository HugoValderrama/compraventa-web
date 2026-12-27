import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { cabecera, Estado, estilos as e } from '@/components/publicaciones-ui';
import { colores, espacio, radio } from '@/constants/tema';
import { usarDatos } from '@/hooks/usar-datos';
import { pesos } from '@/utils/formato';

type Item = {
  id: number; nombre: string; descripcion?: string | null; precio: number; precioBase?: number;
  enOferta?: boolean; calificacion?: number | null; totalResenas?: number;
};
type Datos = {
  tienda: { nombre: string; giro: string | null; sitioWeb: string | null };
  productos: { items: Item[] }; servicios: { items: Item[] };
};
const FILTROS = ['Todo', 'Productos', 'Servicios'] as const;

export default function Tienda() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>('Todo');
  const { datos, error, recargar } = usarDatos<Datos>(`/api/tiendas/${id}?tamanoPagina=100`);

  const productos = (datos?.productos.items ?? []).map((i) => ({ ...i, tipo: 'producto' as const }));
  const servicios = (datos?.servicios.items ?? []).map((i) => ({ ...i, tipo: 'servicio' as const }));
  const todo = [...productos, ...servicios];
  const listas = { Todo: todo, Productos: productos, Servicios: servicios };
  const resenas = todo.reduce((n, i) => n + (i.totalResenas ?? 0), 0);
  const promedio = resenas ? todo.reduce((n, i) => n + (i.calificacion ?? 0) * (i.totalResenas ?? 0), 0) / resenas : 0;

  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.lista}>
      <Stack.Screen options={cabecera('Tienda')} />
      {!datos || error ? <Estado error={error} recargar={recargar} /> : (
        <>
          <Tarjeta>
            <Text style={e.titulo}>{datos.tienda.nombre}</Text>
            {!!datos.tienda.giro && <Text>{datos.tienda.giro}</Text>}
            {!!datos.tienda.sitioWeb && <Text style={e.gris}>{datos.tienda.sitioWeb}</Text>}
            {!!resenas && <Text style={x.azul}>★ {promedio.toFixed(1)} / 5 · {resenas} calificaciones</Text>}
            <Boton texto="Contactar tienda" onPress={() => router.push('/mensajeria')} />
          </Tarjeta>
          <Text style={e.seccion}>Catálogo de la tienda</Text>
          <View style={x.filtros}>
            {FILTROS.map((f) => (
              <Pressable key={f} accessibilityRole="tab" accessibilityState={{ selected: filtro === f }}
                onPress={() => setFiltro(f)} style={[x.filtro, filtro === f && x.activo]}>
                <Text style={filtro === f ? x.azul : undefined}>{f} ({listas[f].length})</Text>
              </Pressable>
            ))}
          </View>
          {!listas[filtro].length && <Text style={e.seccion}>No hay publicaciones.</Text>}
          {listas[filtro].map((i) => (
            <Tarjeta key={`${i.tipo}-${i.id}`}>
              <View style={x.fila}>
                <View style={x.imagen}>
                  <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={x.tipo}>{i.tipo === 'producto' ? 'PRODUCTO' : 'SERVICIO'}</Text>
                  <Text style={x.nombre}>{i.nombre}</Text>
                  {!!i.descripcion && <Text style={e.gris} numberOfLines={2}>{i.descripcion}</Text>}
                  <Text style={e.precio}>{pesos(i.precio)}</Text>
                  {i.enOferta && !!i.precioBase && <Text style={e.gris}>Antes {pesos(i.precioBase)}</Text>}
                </View>
              </View>
              <Boton texto={i.tipo === 'producto' ? 'Ver producto' : 'Ver servicio'}
                onPress={() => router.push({ pathname: `/${i.tipo}/[id]`, params: { id: String(i.id) } })} />
            </Tarjeta>
          ))}
          <Text style={{ color: colores.blanco }}>Precios en pesos chilenos (CLP).</Text>
        </>
      )}
    </ScrollView>
  );
}

const x = StyleSheet.create({
  azul: { color: colores.primario, fontWeight: '700' },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  filtro: { minHeight: 44, justifyContent: 'center', paddingHorizontal: espacio.m, borderRadius: radio, backgroundColor: colores.blanco },
  activo: { borderColor: colores.primario, borderWidth: 2 },
  fila: { flexDirection: 'row', gap: espacio.m },
  imagen: { width: 88, height: 88, borderRadius: radio, backgroundColor: colores.borde, alignItems: 'center', justifyContent: 'center' },
  tipo: { fontSize: 12, fontWeight: '700', color: colores.primario },
  nombre: { fontSize: 15, fontWeight: '700', color: colores.texto },
});
