import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { Tarjeta } from '@/components/base';
import { Boton, EstadoVacio, Miniatura, colores, comun } from '@/components/cotizaciones-ui';
import { api, USAR_API } from '@/services/api';
import { fechaCorta } from '@/utils/fecha-corta';
import { hoyISO, pesos, sumarDias } from '@/utils/formato';

type Cotizacion = {
  id: number;
  estado: string;
  fecha: string;
  validez: string;
  emprendedorNombre: string;
  clienteNombre: string;
  precio: number;
  items: {
    tipo: 'producto' | 'servicio';
    id: number;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
  }[];
};

// En modo de prueba, los dos roles del teléfono comparten las cotizaciones.
const CLAVE_DEMO = 'laguito.cotizaciones.demo.v1';

async function cargarCotizaciones(): Promise<Cotizacion[]> {
  if (USAR_API) return api<Cotizacion[]>('/api/cotizaciones');

  const guardadas = await AsyncStorage.getItem(CLAVE_DEMO);
  if (guardadas !== null) return JSON.parse(guardadas);

  const ejemplos: Cotizacion[] = [
    {
      id: 1, estado: 'Respondida', fecha: sumarDias(-2), validez: sumarDias(13),
      emprendedorNombre: 'Tecnología S.A.', clienteNombre: 'Cliente Demo', precio: 1250000,
      items: [{ tipo: 'producto', id: 2, nombre: 'Impresora 3D Pro', cantidad: 1, precioUnitario: 1250000 }],
    },
    {
      id: 2, estado: 'Solicitada', fecha: sumarDias(-3), validez: sumarDias(4),
      emprendedorNombre: 'ElectroShop', clienteNombre: 'Cliente Demo', precio: 299990,
      items: [{ tipo: 'producto', id: 3, nombre: 'Monitor 4K 32″', cantidad: 1, precioUnitario: 299990 }],
    },
  ];
  await AsyncStorage.setItem(CLAVE_DEMO, JSON.stringify(ejemplos));
  return ejemplos;
}

const estados: Record<string, [string, string]> = {
  Solicitada: ['Pendiente de respuesta', '#805100'],
  Respondida: ['Respondida', '#087243'],
  'Aceptada por el cliente': ['Aceptada', '#087243'],
  'Rechazada por el cliente': ['Rechazada por el cliente', '#B42336'],
  'Rechazada por la tienda': ['Rechazada por la tienda', '#B42336'],
  Expirada: ['Vencida', '#566273'],
};

function Resumen({ cotizacion: c }: { cotizacion: Cotizacion }) {
  const abierta = c.estado === 'Solicitada' || c.estado === 'Respondida';
  const estado = abierta && c.validez < hoyISO() ? 'Expirada' : c.estado;
  const [etiqueta, color] = estados[estado] ?? [estado, colores.texto];
  const primero = c.items[0];
  const numero = String(c.id).padStart(3, '0');
  const estimado = c.estado === 'Solicitada' || c.estado === 'Rechazada por la tienda';

  return (
    <Tarjeta>
      <View style={e.estado}>
        <View style={[e.punto, { backgroundColor: color }]} />
        <Text style={[e.etiqueta, { color }]}>{etiqueta}</Text>
      </View>
      <View style={comun.fila}>
        <Miniatura tipo={primero?.tipo ?? 'producto'} />
        <View style={comun.datos}>
          <Text style={comun.nombre} numberOfLines={2}>
            {primero?.nombre ?? 'Cotización'}{c.items.length > 1 ? ` y ${c.items.length - 1} más` : ''}
          </Text>
          <Text style={comun.nota}>COT {numero} · {c.emprendedorNombre} · {fechaCorta(c.fecha)}</Text>
          <Text style={comun.precio}>{estimado ? 'Estimado' : 'Total'}: {pesos(c.precio)}</Text>
        </View>
      </View>
      {estado === 'Respondida' && <Text style={comun.nota}>Válida hasta el {fechaCorta(c.validez)}</Text>}
      {estado === 'Solicitada' && <Text style={comun.nota}>Plazo para responder: {fechaCorta(c.validez)}</Text>}
      <Boton texto="Ver detalle" onPress={() => router.navigate({
        pathname: '/cotizaciones/[id]', params: { id: String(c.id) },
      })} />
    </Tarjeta>
  );
}

export default function MisCotizaciones() {
  const [lista, setLista] = useState<Cotizacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const consulta = useRef(0);

  const recargar = useCallback(async () => {
    const turno = ++consulta.current;
    setCargando(true);
    setError('');
    try {
      const datos = await cargarCotizaciones();
      if (turno === consulta.current) setLista(datos);
    } catch (ex) {
      if (turno !== consulta.current) return;
      setLista([]);
      setError(ex instanceof Error ? ex.message : 'No se pudieron cargar tus cotizaciones.');
    } finally {
      if (turno === consulta.current) setCargando(false);
    }
  }, []);

  // Al salir se ignoran las lecturas pendientes. Al volver se actualiza el estado.
  useFocusEffect(useCallback(() => {
    void recargar();
    return () => { consulta.current++; };
  }, [recargar]));

  return (
    <FlatList
      style={comun.fondo}
      contentContainerStyle={comun.pagina}
      data={lista}
      keyExtractor={c => String(c.id)}
      refreshing={cargando && lista.length > 0}
      onRefresh={recargar}
      ListHeaderComponent={
        <Boton texto="Solicitar cotización" secundario onPress={() => router.navigate('/cotizaciones/nueva')} />
      }
      renderItem={({ item }) => <Resumen cotizacion={item} />}
      ListEmptyComponent={
        cargando ? <ActivityIndicator size="large" color={colores.blanco} /> :
        error ? <EstadoVacio titulo="No se pudo cargar la lista" descripcion={error}
          textoBoton="Reintentar" onPress={recargar} /> :
        <EstadoVacio titulo="Aún no tienes cotizaciones" descripcion="Solicita una cotización para ver el estado de tu solicitud." />
      }
    />
  );
}

const e = StyleSheet.create({
  estado: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  punto: { width: 8, height: 8, borderRadius: 4 },
  etiqueta: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
});
