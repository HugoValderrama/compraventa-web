import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useAvisoLocal } from '@/components/aviso-ui';
import { Boton } from '@/components/base';
import { EstadoVacio } from '@/components/estados-ui';
import { BarraBusqueda, PestanasContador, TarjetaPedido, TarjetaPedidoEsqueleto } from '@/components/pedidos-ui';
import { colores, espacio } from '@/constants/tema';
import { usarCambioEstado } from '@/hooks/usar-cambio-estado';
import { getReceivedOrders } from '@/services/pedidos';
import type { Pedido } from '@/types';
import { compartirTexto } from '@/utils/compartir-archivo';
import { armarCsv, normalizar } from '@/utils/pedidos-recibidos';

const PAGINA = 5; // pocos datos de prueba: con 5 se puede probar la carga progresiva; súbelo (p. ej. 10) con la API real

const PESTANAS: { clave: string; etiqueta: string; coincide: (p: Pedido) => boolean }[] = [
  { clave: 'todos', etiqueta: 'Todos', coincide: () => true },
  { clave: 'preparar', etiqueta: 'Preparar', coincide: (p) => p.estado === 'Recibido' || p.estado === 'En preparación' },
  { clave: 'enviados', etiqueta: 'Enviados', coincide: (p) => p.estado === 'Enviado' },
  { clave: 'entregados', etiqueta: 'Entregados', coincide: (p) => p.estado === 'Entregado' },
];

const porFechaDesc = (a: Pedido, b: Pedido) => b.fecha.localeCompare(a.fecha) || b.id - a.id;

export default function PedidosRecibidos() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const [pestana, setPestana] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [cantidad, setCantidad] = useState(PAGINA);
  const [generando, setGenerando] = useState(false);
  const { avisar, nodo } = useAvisoLocal();

  const cambio = usarCambioEstado({
    avisar,
    onActualizado: (nuevo) => setPedidos((prev) => prev && prev.map((p) => (p.id === nuevo.id ? nuevo : p))),
  });

  const cargar = useCallback(async () => {
    try {
      const datos = await getReceivedOrders(); // GET /api/orders/received
      setPedidos([...datos].sort(porFechaDesc));
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  // También al volver desde el detalle, para ver los cambios hechos allá.
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const actual = PESTANAS.find((t) => t.clave === pestana) ?? PESTANAS[0];
  const conteos = PESTANAS.map((t) => (pedidos ?? []).filter(t.coincide).length);

  const filtrados = useMemo(() => {
    const texto = normalizar(busqueda.trim().replace(/^#/, ''));
    return (pedidos ?? [])
      .filter(actual.coincide)
      .filter((p) => !texto || String(p.id).includes(texto) || normalizar(p.cliente).includes(texto));
  }, [pedidos, actual, busqueda]);

  const cambiarPestana = (clave: string) => { setPestana(clave); setCantidad(PAGINA); };
  const cambiarBusqueda = (t: string) => { setBusqueda(t); setCantidad(PAGINA); };
  const reintentar = () => { setError(false); setPedidos(null); cargar(); };
  const refrescar = async () => { setRefrescando(true); await cargar(); setRefrescando(false); };
  const verDetalle = (id: number) => router.navigate({ pathname: '/(emprendedor)/pedidos/[id]', params: { id: String(id) } });

  // El CSV respeta pestaña y búsqueda (todos los resultados, no solo los cargados).
  const descargar = async () => {
    if (generando || !filtrados.length) return;
    setGenerando(true);
    try {
      await compartirTexto('pedidos-recibidos.csv', armarCsv(filtrados), 'text/csv', 'Listado de pedidos');
      avisar('Descarga lista');
    } catch {
      avisar('No se pudo generar el listado');
    } finally {
      setGenerando(false);
    }
  };

  let vacio;
  if (error && !pedidos) {
    vacio = <EstadoVacio titulo="No se pudieron cargar los pedidos" textoBoton="Reintentar" onPress={reintentar} />;
  } else if (!pedidos) {
    vacio = (
      <View style={{ gap: espacio.m }}>
        <TarjetaPedidoEsqueleto />
        <TarjetaPedidoEsqueleto />
      </View>
    );
  } else {
    vacio = <EstadoVacio titulo={busqueda.trim() ? 'No se encontraron pedidos para tu búsqueda.' : 'No hay pedidos en esta categoría'} />;
  }

  return (
    <View style={e.pantalla}>
      <View style={e.filtros}>
        <PestanasContador opciones={PESTANAS.map((t, i) => ({ clave: t.clave, etiqueta: t.etiqueta, contador: conteos[i] }))} activa={pestana} onCambiar={cambiarPestana} />
        <BarraBusqueda valor={busqueda} onCambiar={cambiarBusqueda} />
        {pedidos ? (
          <Text accessibilityLiveRegion="polite" style={e.contador}>{`${filtrados.length} ${filtrados.length === 1 ? 'pedido' : 'pedidos'}`}</Text>
        ) : null}
      </View>
      <FlatList
        data={filtrados.slice(0, cantidad)}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => <TarjetaPedido pedido={item} ocupado={cambio.ocupado} onVer={() => verDetalle(item.id)} onAvanzar={() => cambio.pedirCambio(item)} />}
        ListEmptyComponent={vacio}
        ListFooterComponent={pedidos && filtrados.length ? (
          <Boton texto={generando ? 'Generando listado…' : 'Descargar listado'} secundario deshabilitado={generando} onPress={descargar} />
        ) : null}
        contentContainerStyle={e.lista}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => { if (cantidad < filtrados.length) setCantidad((n) => n + PAGINA); }}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={colores.blanco} colors={[colores.primario]} />}
      />
      {nodo}
      {cambio.nodos}
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  filtros: { paddingHorizontal: espacio.l, paddingTop: espacio.l, paddingBottom: espacio.s, gap: espacio.s },
  contador: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  lista: { padding: espacio.l, paddingTop: espacio.s, gap: espacio.m, flexGrow: 1 },
});
