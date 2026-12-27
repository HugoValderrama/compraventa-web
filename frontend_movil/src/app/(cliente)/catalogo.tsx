import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Boton, Campo, Tarjeta } from '@/components/base';
import { colores, espacio, radio } from '@/constants/tema';
import { useApp } from '@/context/app';
import { api } from '@/services/api';
import { pesos } from '@/utils/formato';

type Tipo = 'producto' | 'servicio';
type Publicacion = {
  id: number; nombre: string; tiendaNombre: string; precio: number; precioBase: number;
  enOferta: boolean; calificacion: number | null; totalResenas: number; fechaPublicacion: string;
  tieneVariantes?: boolean; stockDisponible?: number; disponible?: boolean;
};
type Item = Publicacion & { tipo: Tipo };
type Categoria = { id: number; nombre: string };
type Pagina = { items: Publicacion[]; total: number; tienePaginaSiguiente: boolean; categoriasDisponibles: Categoria[] };

const ORDENES = [
  ['recientes', 'Recientes'], ['precio_asc', 'Menor precio'], ['precio_desc', 'Mayor precio'],
  ['calificacion_desc', 'Mejor calificados'], ['nombre_asc', 'Nombre'],
] as const;

type Filtros = {
  orden: (typeof ORDENES)[number][0]; categoriaId?: number; tipos: Tipo[];
  precioMin: string; precioMax: string; calificacionMin: number;
};
const INICIALES: Filtros = { orden: 'recientes', tipos: ['producto', 'servicio'], precioMin: '', precioMax: '', calificacionMin: 0 };

// Productos y servicios vienen de endpoints distintos, así que se ordenan acá al juntarlos.
function comparar(orden: Filtros['orden']) {
  return (a: Item, b: Item) => {
    if (orden === 'precio_asc') return a.precio - b.precio;
    if (orden === 'precio_desc') return b.precio - a.precio;
    if (orden === 'calificacion_desc') return (b.calificacion ?? 0) - (a.calificacion ?? 0);
    if (orden === 'nombre_asc') return a.nombre.localeCompare(b.nombre);
    return b.fechaPublicacion.localeCompare(a.fechaPublicacion);
  };
}

function consulta(f: Filtros, buscar: string, pagina: number) {
  const p = [`orden=${f.orden}`, `pagina=${pagina}`];
  if (buscar) p.push(`buscar=${encodeURIComponent(buscar)}`);
  if (f.categoriaId) p.push(`categoriaId=${f.categoriaId}`);
  if (f.precioMin) p.push(`precioMin=${f.precioMin}`);
  if (f.precioMax) p.push(`precioMax=${f.precioMax}`);
  if (f.calificacionMin) p.push(`calificacionMin=${f.calificacionMin}`);
  return p.join('&');
}

function Opcion({ texto, activa, onPress }: { texto: string; activa: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: activa }} onPress={onPress} style={[e.opcion, activa && e.opcionActiva]}>
      <Text style={activa ? e.azul : undefined}>{texto}</Text>
    </Pressable>
  );
}

export default function Catalogo() {
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  const [filtros, setFiltros] = useState(INICIALES);
  const [borrador, setBorrador] = useState(INICIALES);
  const [abierto, setAbierto] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const peticion = useRef(0);
  const { items: carrito, setItems: setCarrito } = useApp();

  const agregar = (p: Item) =>
    setCarrito((actual) => {
      // El carrito aún tiene datos de prueba: uno con el mismo id pero otro nombre se reemplaza.
      const previo = actual.find((c) => c.id === p.id && c.nombre === p.nombre);
      const stock = p.stockDisponible ?? 1;
      const nuevo = { id: p.id, nombre: p.nombre, tienda: p.tiendaNombre, precio: p.precio, stock,
        cantidad: previo ? Math.min(stock, previo.cantidad + 1) : 1 };
      return [...actual.filter((c) => c.id !== p.id), nuevo];
    });

  const cargar = useCallback(async (n: number) => {
    const actual = ++peticion.current;
    setCargando(true);
    setError('');
    try {
      const respuestas = await Promise.all(
        filtros.tipos.map(async (tipo) => {
          const r = await api<Pagina>(`/api/${tipo}s?${consulta(filtros, buscar, n)}`, { auth: false });
          return { ...r, items: r.items.map((i): Item => ({ ...i, tipo })) };
        }),
      );
      if (actual !== peticion.current) return; // llegó tarde: ya hay otra búsqueda
      const nuevos = respuestas.flatMap((r) => r.items);
      setItems((previos) => [...(n === 1 ? [] : previos), ...nuevos].sort(comparar(filtros.orden)));
      setTotal(respuestas.reduce((s, r) => s + r.total, 0));
      setHayMas(respuestas.some((r) => r.tienePaginaSiguiente));
      setCategorias(respuestas[0]?.categoriasDisponibles ?? []);
      setPagina(n);
    } catch (err) {
      if (actual !== peticion.current) return;
      setError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo.');
      if (n === 1) { setItems([]); setTotal(0); setHayMas(false); }
    } finally {
      if (actual === peticion.current) setCargando(false);
    }
  }, [filtros, buscar]);

  useEffect(() => { cargar(1); }, [cargar]);

  // Búsqueda o filtro que llega desde Inicio.
  const params = useLocalSearchParams<{ buscar?: string; precioMax?: string; t?: string }>();
  useEffect(() => {
    if (!params.t) return;
    setTexto(params.buscar ?? '');
    setBuscar(params.buscar ?? '');
    setFiltros({ ...INICIALES, precioMax: params.precioMax ?? '', tipos: params.precioMax ? ['producto'] : INICIALES.tipos });
  }, [params.t, params.buscar, params.precioMax]);

  const cambiar = (cambio: Partial<Filtros>) => setBorrador((b) => ({ ...b, ...cambio }));
  const alternarTipo = (t: Tipo) => {
    const tipos = borrador.tipos.includes(t) ? borrador.tipos.filter((x) => x !== t) : [...borrador.tipos, t];
    if (tipos.length) cambiar({ tipos });
  };
  const rangoInvalido = !!borrador.precioMin && !!borrador.precioMax && Number(borrador.precioMin) > Number(borrador.precioMax);

  return (
    <View style={e.fondo}>
      <FlatList
        data={items}
        keyExtractor={(i) => `${i.tipo}-${i.id}`}
        contentContainerStyle={e.lista}
        ListHeaderComponent={
          <View style={{ gap: espacio.m }}>
            <TextInput style={e.buscador} placeholder="Buscar productos o servicios" accessibilityLabel="Buscar"
              value={texto} onChangeText={setTexto} maxLength={100} returnKeyType="search"
              onSubmitEditing={() => setBuscar(texto.trim())} />
            <Boton secundario texto="Filtrar y ordenar" onPress={() => { setBorrador(filtros); setAbierto(true); }} />
            <Text style={e.sobreFondo}>{total} resultados · Precios en CLP</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Tarjeta>
            <View style={e.fila}>
              <View style={e.imagen}>
                <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
              </View>
              <View style={e.datos}>
                <Text style={[e.tipo, e.azul]}>{item.tipo === 'producto' ? 'Producto' : 'Servicio'}</Text>
                <Text style={e.nombre}>{item.nombre}</Text>
                <Text style={e.gris}>{item.tiendaNombre}</Text>
                <Text style={[e.precio, e.azul]}>{pesos(item.precio)}</Text>
                {item.enOferta && <Text style={[e.gris, e.tachado]}>{pesos(item.precioBase)}</Text>}
                <Text style={e.gris}>
                  {item.totalResenas ? `★ ${item.calificacion} (${item.totalResenas} reseñas)` : 'Sin reseñas'}
                </Text>
              </View>
            </View>
            {item.tipo === 'servicio' ? (
              <Boton texto="Solicitar cotización"
                onPress={() => router.push({ pathname: '/cotizaciones/nueva', params: { servicioId: String(item.id) } })} />
            ) : !item.tieneVariantes && item.disponible !== false ? (
              <Boton texto={carrito.some((c) => c.id === item.id && c.nombre === item.nombre) ? 'Agregar otro al carrito' : 'Agregar al carrito'}
                onPress={() => agregar(item)} />
            ) : null}
            <Boton secundario texto={item.tipo === 'producto' ? 'Ver producto' : 'Ver servicio'}
              onPress={() => router.push({ pathname: `/${item.tipo}/[id]`, params: { id: String(item.id) } })} />
          </Tarjeta>
        )}
        ListFooterComponent={
          <View style={{ gap: espacio.m }}>
            {cargando && <ActivityIndicator color={colores.blanco} />}
            {!!error && (
              <Tarjeta>
                <Text>{error}</Text>
                <Boton texto="Reintentar" onPress={() => cargar(items.length ? pagina + 1 : 1)} />
              </Tarjeta>
            )}
            {!cargando && !error && !items.length && <Text style={e.sobreFondo}>No hay resultados. Prueba con otros filtros.</Text>}
            {!!items.length && <Text style={e.sobreFondo}>Mostrando 1–{items.length} de {total}</Text>}
            {!cargando && !error && hayMas && <Boton secundario texto="Ver más" onPress={() => cargar(pagina + 1)} />}
          </View>
        }
      />
      <Modal visible={abierto} animationType="slide" onRequestClose={() => setAbierto(false)}>
        <ScrollView style={e.fondo} contentContainerStyle={[e.lista, { paddingTop: 48 }]} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" onPress={() => setAbierto(false)} style={{ minHeight: 44 }}>
            <Text style={[e.precio, e.sobreFondo]}>← Filtrar por</Text>
          </Pressable>
          <Tarjeta>
          <Text style={e.precio}>Ordenar</Text>
          <View style={e.opciones}>
            {ORDENES.map(([v, t]) => <Opcion key={v} texto={t} activa={borrador.orden === v} onPress={() => cambiar({ orden: v })} />)}
          </View>
          <Text style={e.precio}>Tipo</Text>
          <View style={e.opciones}>
            <Opcion texto="Productos" activa={borrador.tipos.includes('producto')} onPress={() => alternarTipo('producto')} />
            <Opcion texto="Servicios" activa={borrador.tipos.includes('servicio')} onPress={() => alternarTipo('servicio')} />
          </View>
          <Text style={e.precio}>Categoría</Text>
          <View style={e.opciones}>
            <Opcion texto="Todas" activa={!borrador.categoriaId} onPress={() => cambiar({ categoriaId: undefined })} />
            {categorias.map((c) => <Opcion key={c.id} texto={c.nombre} activa={borrador.categoriaId === c.id} onPress={() => cambiar({ categoriaId: c.id })} />)}
          </View>
          <Text style={e.precio}>Precio (CLP)</Text>
          <View style={e.fila}>
          <View style={{ flex: 1 }}><Campo etiqueta="Mín. $" keyboardType="number-pad" maxLength={9} value={borrador.precioMin}
            onChangeText={(t) => cambiar({ precioMin: t.replace(/\D/g, '') })} /></View>
          <View style={{ flex: 1 }}><Campo etiqueta="Máx. $" keyboardType="number-pad" maxLength={9} value={borrador.precioMax}
            onChangeText={(t) => cambiar({ precioMax: t.replace(/\D/g, '') })}
            error={rangoInvalido ? 'Debe ser mayor o igual al mínimo.' : undefined} /></View>
          </View>
          <Text style={e.precio}>Calificación</Text>
          <View style={e.opciones}>
            {[0, 4, 3].map((n) => <Opcion key={n} texto={n ? `${n} ★ o más` : 'Todas'} activa={borrador.calificacionMin === n} onPress={() => cambiar({ calificacionMin: n })} />)}
          </View>
        <Boton texto="Aplicar filtros" deshabilitado={rangoInvalido} onPress={() => { setFiltros(borrador); setAbierto(false); }} />
        <Boton texto="Restablecer" secundario onPress={() => setBorrador(INICIALES)} />
          </Tarjeta>
        </ScrollView>
      </Modal>
    </View>
  );
}

const e = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  lista: { padding: espacio.l, gap: espacio.m },
  buscador: { minHeight: 48, backgroundColor: colores.blanco, borderRadius: radio, paddingHorizontal: espacio.m },
  sobreFondo: { color: colores.blanco },
  fila: { flexDirection: 'row', gap: espacio.m },
  imagen: { width: 88, height: 88, borderRadius: radio, backgroundColor: colores.borde, alignItems: 'center', justifyContent: 'center' },
  datos: { flex: 1, gap: 2 },
  tipo: { fontSize: 12, fontWeight: '700' },
  nombre: { fontSize: 15, fontWeight: '700', color: colores.texto },
  precio: { fontSize: 17, fontWeight: '700', color: colores.texto },
  gris: { color: colores.textoSecundario },
  tachado: { textDecorationLine: 'line-through' },
  azul: { color: colores.primario },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  opcion: { minHeight: 44, justifyContent: 'center', paddingHorizontal: espacio.m, borderRadius: radio, borderWidth: 1, borderColor: colores.borde },
  opcionActiva: { borderColor: colores.primario, borderWidth: 2 },
});
