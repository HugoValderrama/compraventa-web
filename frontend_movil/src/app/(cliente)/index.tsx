import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { aviso } from '@/components/lg';
import { Boton, Tarjeta } from '@/components/base';
import { estilos as e } from '@/components/publicaciones-ui';
import { colores, espacio, radio } from '@/constants/tema';
import { usarDatos } from '@/hooks/usar-datos';

type Lista = { items: { emprendedorId: string; tiendaNombre: string }[] };

// El "t" hace que el catálogo vuelva a aplicar la búsqueda aunque se repita.
const irAlCatalogo = (params: { buscar?: string; precioMax?: string }) =>
  router.navigate({ pathname: '/catalogo', params: { buscar: '', precioMax: '', ...params, t: String(Date.now()) } });

function Seccion({ titulo, texto, boton, onPress }: { titulo: string; texto: string; boton: string; onPress: () => void }) {
  return (
    <Tarjeta>
      <Text style={e.titulo}>{titulo}</Text>
      <Text style={e.gris}>{texto}</Text>
      <Boton texto={boton} onPress={onPress} />
    </Tarjeta>
  );
}

function Tiendas() {
  const productos = usarDatos<Lista>('/api/productos?tamanoPagina=30');
  const servicios = usarDatos<Lista>('/api/servicios?tamanoPagina=30');
  const tiendas = [...new Map(
    [...(productos.datos?.items ?? []), ...(servicios.datos?.items ?? [])].map((i) => [i.emprendedorId, i.tiendaNombre]),
  )];
  const error = productos.error || servicios.error;
  return (
    <Tarjeta>
      {!!error && <Text>{error}</Text>}
      {!error && !tiendas.length && <Text>{productos.datos && servicios.datos ? 'No hay tiendas todavía.' : 'Cargando…'}</Text>}
      {tiendas.map(([id, nombre]) => (
        <Boton key={id} secundario texto={nombre} onPress={() => router.push({ pathname: '/tienda/[id]', params: { id } })} />
      ))}
    </Tarjeta>
  );
}

export default function Inicio() {
  const [texto, setTexto] = useState('');
  const [verTiendas, setVerTiendas] = useState(false);
  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.lista} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerTitle: 'Bienvenido' }} />
      <TextInput style={x.buscador} placeholder="Buscar productos y servicios..." accessibilityLabel="Buscar"
        value={texto} onChangeText={setTexto} maxLength={100} returnKeyType="search"
        onSubmitEditing={() => irAlCatalogo({ buscar: texto.trim() })} />
      {[['Solo por hoy', 'HASTA 50% OFF'], ['Las mejores ofertas de computadores', 'HASTA 40% OFF']].map(([chico, grande]) => (
        <Pressable key={grande} accessibilityRole="button" style={x.oferta} onPress={() => irAlCatalogo({})}>
          <Text style={x.blanco}>{chico}</Text>
          <Text style={[x.blanco, x.grande]}>{grande}</Text>
        </Pressable>
      ))}
      <Seccion titulo="Nuestras categorías" texto="Encuentra ropa, inmuebles, computadores y más."
        boton="Ir a categorías" onPress={() => irAlCatalogo({})} />
      <Seccion titulo="Menos de $10.000" texto="Descubre productos con precios más bajos."
        boton="Mostrar productos" onPress={() => irAlCatalogo({ precioMax: '10000' })} />
      <Seccion titulo="Tiendas oficiales" texto="Encuentra tus marcas y productos favoritos."
        boton={verTiendas ? 'Ocultar tiendas' : 'Mostrar tiendas'} onPress={() => setVerTiendas(!verTiendas)} />
      {verTiendas && <Tiendas />}
      <Seccion titulo="¿Necesitas ayuda?" texto="Resuelve tus dudas sobre consultas o ventas."
        boton="Ir a ayuda" onPress={() => aviso('Esta sección estará disponible pronto.')} />
    </ScrollView>
  );
}

const x = StyleSheet.create({
  buscador: { minHeight: 48, backgroundColor: colores.blanco, borderRadius: radio, paddingHorizontal: espacio.m },
  oferta: { backgroundColor: colores.primario, borderRadius: 16, padding: espacio.l, gap: 4 },
  blanco: { color: colores.blanco, fontWeight: '700' },
  grande: { fontSize: 22 },
});
