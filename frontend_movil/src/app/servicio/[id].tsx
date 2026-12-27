import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { cabecera, Estado, estilos as e } from '@/components/publicaciones-ui';
import { colores, espacio, radio } from '@/constants/tema';
import { usarDatos } from '@/hooks/usar-datos';
import { pesos } from '@/utils/formato';

type Pregunta = { id: number; texto: string; respuesta: { texto?: string; respuesta?: string } | null };
type Resena = { id: number; autor: string; puntuacion: number; comentario: string | null };
type Pagina<T> = { items: T[]; total: number; promedio?: number | null };
const PESTANAS = ['Preguntas', 'Especificaciones', 'Reseñas'] as const;

export default function DetalleServicio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]>('Preguntas');
  const { datos, error, recargar } = usarDatos<any>(`/api/servicios/${id}`);
  const preguntas = usarDatos<Pagina<Pregunta>>(`/api/preguntas?tipo=servicio&publicacionId=${id}&tamanoPagina=20`);
  const resenas = usarDatos<Pagina<Resena>>(`/api/resenas?tipo=servicio&publicacionId=${id}&tamanoPagina=20`);
  // El backend tiene dos formatos para este detalle; se aceptan ambos.
  const s = datos?.servicio ? { ...datos.caracteristicas, ...datos.servicio } : datos;

  const especificaciones = s ? ([['Descripción', s.descripcion], ['Cupos', s.cupos], ['Horario', s.diasHorario],
    ['Próxima fecha', s.proximaFecha], ['Condiciones', s.condiciones]] as const).filter(([, v]) => !!v) : [];
  const total = { Preguntas: preguntas.datos?.total, Especificaciones: undefined, Reseñas: resenas.datos?.total };
  const lista = pestana === 'Preguntas' ? preguntas : resenas;

  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.lista}>
      <Stack.Screen options={cabecera('Servicio')} />
      {!s || error ? <Estado error={error} recargar={recargar} /> : (
        <>
          <Tarjeta>
            {s.foto ? <Image source={{ uri: s.foto }} style={x.foto} /> : <View style={x.foto} />}
            {!!s.categoria && <Text style={x.categoria}>{s.categoria}</Text>}
            <Text style={e.titulo}>{s.nombre}</Text>
            {!!resenas.datos?.total && <Text style={e.gris}>★ {resenas.datos.promedio} ({resenas.datos.total} reseñas)</Text>}
            <Text style={e.precio}>{pesos(s.precio)}{s.unidadCobro ? ` / ${s.unidadCobro}` : ''}</Text>
            {!!s.restriccionEdad && s.restriccionEdad !== 'Ninguna' && <Text style={x.aviso}>⚠ {s.restriccionEdad}</Text>}
            {([['Duración', s.duracion], ['Ubicación', s.ubicacion], ['Modalidad', s.modalidad], ['Incluye', s.incluye]] as const)
              .filter(([, v]) => !!v)
              .map(([k, v]) => <Text key={k}>{k}: {v}</Text>)}
            {s.permiteCotizacion !== false && (
              <Boton texto="Solicitar servicio"
                onPress={() => router.push({ pathname: '/cotizaciones/nueva', params: { servicioId: id } })} />
            )}
            <Boton secundario texto="Contactar proveedor" onPress={() => router.push('/mensajeria')} />
            <Boton secundario texto="Ver tienda"
              onPress={() => router.push({ pathname: '/tienda/[id]', params: { id: s.emprendedorId } })} />
          </Tarjeta>
          <Tarjeta>
            <View style={x.pestanas}>
              {PESTANAS.map((p) => (
                <Pressable key={p} accessibilityRole="tab" accessibilityState={{ selected: pestana === p }}
                  onPress={() => setPestana(p)} style={[x.pestana, pestana === p && x.activa]}>
                  <Text style={pestana === p ? x.categoria : undefined}>{p}{total[p] !== undefined ? ` (${total[p]})` : ''}</Text>
                </Pressable>
              ))}
            </View>
            {pestana === 'Especificaciones' ? (
              especificaciones.map(([k, v]) => <Text key={k}><Text style={x.negrita}>{k}: </Text>{v}</Text>)
            ) : !lista.datos || lista.error ? (
              <Estado error={lista.error} recargar={lista.recargar} />
            ) : !lista.datos.items.length ? (
              <Text style={e.gris}>Todavía no hay {pestana.toLowerCase()}.</Text>
            ) : pestana === 'Preguntas' ? (
              preguntas.datos?.items.map((p) => (
                <View key={p.id} style={{ gap: 4 }}>
                  <Text style={x.negrita}>{p.texto}</Text>
                  <Text style={e.gris}>{p.respuesta ? `↳ ${p.respuesta.texto ?? p.respuesta.respuesta}` : 'Sin respuesta todavía'}</Text>
                </View>
              ))
            ) : (
              resenas.datos?.items.map((r) => (
                <View key={r.id} style={{ gap: 4 }}>
                  <Text style={x.negrita}>{r.autor} · ★ {r.puntuacion}</Text>
                  {!!r.comentario && <Text style={e.gris}>{r.comentario}</Text>}
                </View>
              ))
            )}
          </Tarjeta>
        </>
      )}
    </ScrollView>
  );
}

const x = StyleSheet.create({
  foto: { height: 180, borderRadius: radio, backgroundColor: colores.borde },
  categoria: { color: colores.primario, fontWeight: '700' },
  aviso: { fontWeight: '700', color: colores.texto },
  negrita: { fontWeight: '700', color: colores.texto },
  pestanas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  pestana: { minHeight: 44, justifyContent: 'center', paddingHorizontal: espacio.m, borderRadius: radio, borderWidth: 1, borderColor: colores.borde },
  activa: { borderColor: colores.primario, borderWidth: 2 },
});
