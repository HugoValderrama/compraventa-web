import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { PestanasEstado, TarjetaCompra, TarjetaEsqueleto } from '@/components/compras-ui';
import { EstadoVacio } from '@/components/estados-ui';
import { colores, espacio } from '@/constants/tema';
import { getPurchases } from '@/services/pedidos';
import type { EstadoPedido, Pedido } from '@/types';

const PAGINA = 10;
const EN_CURSO: EstadoPedido[] = ['Recibido', 'En preparación', 'Enviado'];

const PESTANAS: { clave: string; etiqueta: string; coincide: (p: Pedido) => boolean; vacio: string }[] = [
  { clave: 'todas', etiqueta: 'Todas', coincide: () => true, vacio: 'Aún no tienes compras' },
  { clave: 'curso', etiqueta: 'En curso', coincide: (p) => EN_CURSO.includes(p.estado), vacio: 'Aún no tienes compras en curso' },
  { clave: 'entregadas', etiqueta: 'Entregadas', coincide: (p) => p.estado === 'Entregado', vacio: 'Aún no tienes compras entregadas' },
];

const porFechaDesc = (a: Pedido, b: Pedido) => b.fecha.localeCompare(a.fecha) || b.id - a.id;

export default function MisCompras() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const [pestana, setPestana] = useState('todas');
  const [cantidad, setCantidad] = useState(PAGINA);

  // Se carga todo una vez y las pestañas filtran en memoria (así cambiar de pestaña no recarga).
  const cargar = useCallback(async () => {
    try {
      const datos = await getPurchases(); // GET /api/orders/mine
      setPedidos([...datos].sort(porFechaDesc));
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  // También al volver a la pantalla, para que aparezca una compra recién hecha.
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const actual = PESTANAS.find((p) => p.clave === pestana) ?? PESTANAS[0];
  const filtradas = useMemo(() => (pedidos ?? []).filter(actual.coincide), [pedidos, actual]);

  const cambiarPestana = (clave: string) => { setPestana(clave); setCantidad(PAGINA); };
  const reintentar = () => { setError(false); setPedidos(null); cargar(); };
  const refrescar = async () => { setRefrescando(true); await cargar(); setRefrescando(false); };
  const verDetalle = (id: number) => router.navigate({ pathname: '/compras/[id]', params: { id: String(id) } });

  let vacio;
  if (error && !pedidos) {
    vacio = <EstadoVacio titulo="No se pudieron cargar las compras" textoBoton="Reintentar" onPress={reintentar} />;
  } else if (!pedidos) {
    vacio = (
      <View style={{ gap: espacio.m }}>
        <TarjetaEsqueleto />
        <TarjetaEsqueleto />
      </View>
    );
  } else {
    vacio = <EstadoVacio titulo={actual.vacio} textoBoton="Ir al catálogo" onPress={() => router.navigate('/catalogo')} />;
  }

  return (
    <View style={e.pantalla}>
      <View style={e.pestanas}>
        <PestanasEstado opciones={PESTANAS} activa={pestana} onCambiar={cambiarPestana} />
      </View>
      <FlatList
        data={filtradas.slice(0, cantidad)}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => <TarjetaCompra pedido={item} onPress={() => verDetalle(item.id)} />}
        ListEmptyComponent={vacio}
        contentContainerStyle={e.lista}
        onEndReached={() => { if (cantidad < filtradas.length) setCantidad((n) => n + PAGINA); }}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={colores.blanco} colors={[colores.primario]} />}
      />
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  pestanas: { paddingHorizontal: espacio.l, paddingTop: espacio.l, paddingBottom: espacio.s },
  lista: { padding: espacio.l, paddingTop: espacio.s, gap: espacio.m, flexGrow: 1 },
});
