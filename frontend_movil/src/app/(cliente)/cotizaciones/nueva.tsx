import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Tarjeta } from '@/components/base';
import { AvisoError, Boton, Miniatura, Volver, colores, comun } from '@/components/cotizaciones-ui';
import { espacio, radio } from '@/constants/tema';
import { api, USAR_API } from '@/services/api';
import { hoyISO, pesos, sumarDias } from '@/utils/formato';
import { normalizar } from '@/utils/pedidos-recibidos';

type Tipo = 'producto' | 'servicio';
type Publicacion = {
  id: number;
  tipo: Tipo;
  nombre: string;
  precio: number;
  emprendedorId: string;
  tiendaNombre: string;
};

type Seleccion = Publicacion & { cantidad: number };
type Agregar = (publicacion: Publicacion) => void;
type Pagina = { items: Omit<Publicacion, 'tipo'>[]; tienePaginaSiguiente: boolean };

const MAX_ITEMS = 50;
const MAX_CANTIDAD = 1000;
const MAX_TOTAL = 2_147_483_647;
const CLAVE_DEMO = 'laguito.cotizaciones.demo.v1';

// Un producto y un servicio pueden tener el mismo número en la base.
const clave = (p: Publicacion) => `${p.tipo}-${p.id}`;
const monto = (items: Seleccion[]) => items.reduce((s, i) => s + i.precio * i.cantidad, 0);
const mensaje = (ex: unknown) => ex instanceof Error ? ex.message : 'No se pudo completar la operación.';

const tienda = { emprendedorId: 'demo', tiendaNombre: 'Tecnología S.A.' };
const otraTienda = { emprendedorId: 'demo2', tiendaNombre: 'ElectroShop' };
const catalogo: Publicacion[] = [
  { ...tienda, tipo: 'servicio', id: 1, nombre: 'Servicio de consultoría en TI', precio: 150000 },
  { ...tienda, tipo: 'producto', id: 1, nombre: 'Kit de herramientas Pro (Premium)', precio: 89900 },
  { ...tienda, tipo: 'producto', id: 2, nombre: 'Impresora 3D Pro', precio: 1250000 },
  { ...otraTienda, tipo: 'producto', id: 3, nombre: 'Monitor 4K 32″', precio: 299990 },
  { ...otraTienda, tipo: 'servicio', id: 2, nombre: 'Instalación de redes', precio: 60000 },
  { ...tienda, tipo: 'servicio', id: 3, nombre: 'Mantención de computadores', precio: 35000 },
];

function buscarDemo(texto: string) {
  const filtro = normalizar(texto);
  return catalogo.filter(p => normalizar(`${p.nombre} ${p.tipo} ${p.tiendaNombre}`).includes(filtro));
}

async function buscarPublicaciones(texto: string, pagina: number) {
  if (!USAR_API) return { items: buscarDemo(texto), mas: false };
  const consulta = `?buscar=${encodeURIComponent(texto)}&pagina=${pagina}&tamanoPagina=6`;
  const obtener = async (tipo: Tipo) => {
    const datos = await api<Pagina>(`/api/${tipo}s${consulta}`, { auth: false });
    return { items: datos.items.map(p => ({ ...p, tipo })), mas: datos.tienePaginaSiguiente };
  };
  const [productos, servicios] = await Promise.all([obtener('producto'), obtener('servicio')]);
  return { items: [...productos.items, ...servicios.items], mas: productos.mas || servicios.mas };
}

function agruparPorTienda(items: Seleccion[]) {
  const grupos = new Map<string, Seleccion[]>();
  for (const item of items) {
    const grupo = grupos.get(item.emprendedorId) ?? [];
    grupo.push(item);
    grupos.set(item.emprendedorId, grupo);
  }
  return [...grupos.values()];
}

async function solicitar(seleccion: Seleccion[], grupos: Seleccion[][]) {
  if (USAR_API) {
    // El servidor calcula el valor y crea una solicitud por emprendedor.
    const items = seleccion.map(({ tipo, id, cantidad }) => ({ tipo, id, cantidad }));
    const creadas = await api<{ id: number }[]>('/api/cotizaciones', { metodo: 'POST', cuerpo: { items } });
    if (!creadas.length) throw new Error('No se confirmó el envío. Revisa Mis cotizaciones.');
    return;
  }

  // La misma lista que lee Mis cotizaciones al volver a la pantalla.
  const anteriores: { id: number }[] = JSON.parse(await AsyncStorage.getItem(CLAVE_DEMO) ?? '[]');
  const ultimo = anteriores.reduce((n, c) => Math.max(n, c.id), 0);
  const nuevas = grupos.map((grupo, indice) => ({
    id: ultimo + indice + 1,
    estado: 'Solicitada',
    fecha: hoyISO(),
    validez: sumarDias(7),
    clienteNombre: 'Cliente Demo',
    emprendedorId: grupo[0].emprendedorId,
    emprendedorNombre: grupo[0].tiendaNombre,
    precio: monto(grupo),
    items: grupo.map(({ tipo, id, nombre, cantidad, precio }) => ({
      tipo, id, nombre, cantidad, precioUnitario: precio,
    })),
  }));
  await AsyncStorage.setItem(CLAVE_DEMO, JSON.stringify([...nuevas, ...anteriores]));
}

function Resultados({ texto, agregar, cerrar }: { texto: string; agregar: Agregar; cerrar: () => void }) {
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<Awaited<ReturnType<typeof buscarPublicaciones>>>();
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    const temporizador = setTimeout(async () => {
      try {
        const resultado = await buscarPublicaciones(texto, pagina);
        if (activo) setDatos(resultado);
      } catch (ex) {
        if (activo) setError(mensaje(ex));
      }
    }, 300);
    return () => { activo = false; clearTimeout(temporizador); };
  }, [texto, pagina, intento]);

  const cambiar = (siguiente: number) => {
    setDatos(undefined);
    setError('');
    setPagina(siguiente);
    setIntento(n => n + 1);
  };
  return (
    <View style={comun.seccion}>
      <View style={comun.entre}>
        <Text style={comun.nombre}>{texto ? 'Resultados' : 'Catálogo'}</Text>
        <Pressable accessibilityRole="button" onPress={cerrar} style={e.enlace}><Text style={e.accion}>Cerrar</Text></Pressable>
      </View>
      {error ? (
        <>
          <AvisoError texto={error} />
          <Boton texto="Reintentar" secundario onPress={() => cambiar(pagina)} />
        </>
      ) : !datos ? <ActivityIndicator accessibilityLabel="Buscando" color={colores.fondo} /> : (
        <>
          {!datos.items.length && <Text style={comun.nota}>No encontramos resultados. Prueba con otro nombre.</Text>}
          {datos.items.map(p => (
            <Pressable key={clave(p)} accessibilityRole="button" accessibilityLabel={`Agregar ${p.nombre}, ${pesos(p.precio)}`}
              onPress={() => agregar(p)} style={({ pressed }) => [comun.fila, comun.separador, pressed && { opacity: 0.6 }]}>
              <View style={comun.datos}>
                <Text style={comun.nombre}>{p.nombre}</Text>
                <Text style={comun.nota}>{p.tipo === 'producto' ? 'Producto' : 'Servicio'} · {p.tiendaNombre}</Text>
                <Text style={comun.precio}>{pesos(p.precio)}</Text>
              </View>
              <Ionicons name="add-circle-outline" color={colores.fondo} size={32} />
            </Pressable>
          ))}
          {(pagina > 1 || datos.mas) && (
            <View style={comun.entre}>
              <Boton secundario texto="Anterior" deshabilitado={pagina === 1} onPress={() => cambiar(pagina - 1)} />
              <Boton secundario texto="Siguiente" deshabilitado={!datos.mas} onPress={() => cambiar(pagina + 1)} />
            </View>
          )}
        </>
      )}
    </View>
  );
}

function Buscador({ agregar, ocupado }: { agregar: Agregar; ocupado: boolean }) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => { Keyboard.dismiss(); setAbierto(false); setTexto(''); };
  return (
    <Tarjeta>
      <Text style={comun.nombre}>Buscar productos o servicios</Text>
      <TextInput selectionColor={colores.primario} cursorColor={colores.fondo} style={comun.campo} maxLength={100} autoCorrect={false} editable={!ocupado}
        accessibilityLabel="Buscar productos o servicios" placeholder="Escribe para buscar…" placeholderTextColor={colores.texto}
        value={texto} onChangeText={t => { setTexto(t); setAbierto(true); }}
        returnKeyType="search" onSubmitEditing={() => setAbierto(true)} />
      {abierto && !ocupado
        ? <Resultados key={texto.trim()} texto={texto.trim()} agregar={p => { cerrar(); agregar(p); }} cerrar={cerrar} />
        : <Boton secundario texto="+  Agregar" deshabilitado={ocupado} onPress={() => { Keyboard.dismiss(); setAbierto(true); }} />}
    </Tarjeta>
  );
}

export default function SolicitarCotizacion() {
  const [items, setItems] = useState<Seleccion[]>([]);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const bloqueo = useRef(false);
  const grupos = agruparPorTienda(items);
  const exceso = grupos.some(grupo => monto(grupo) > MAX_TOTAL);

  const cambiar = (p: Publicacion, cantidad: number) => {
    if (bloqueo.current) return;
    if (cantidad > MAX_CANTIDAD) { setError('El máximo es de 1.000 unidades por ítem.'); return; }
    const existe = items.some(i => clave(i) === clave(p));
    if (!existe && items.length >= MAX_ITEMS) { setError('Puedes agregar hasta 50 ítems distintos.'); return; }
    setError('');
    if (!cantidad) setItems(items.filter(i => clave(i) !== clave(p)));
    else if (existe) setItems(items.map(i => clave(i) === clave(p) ? { ...i, cantidad } : i));
    else setItems([...items, { ...p, cantidad }]);
  };

  const enviar = async () => {
    if (bloqueo.current || !items.length || exceso) return;
    bloqueo.current = true;
    setEnviando(true);
    setError('');
    try {
      await solicitar(items, grupos);
      setItems([]);
      router.navigate('/cotizaciones');
    } catch (ex) {
      setError(mensaje(ex));
    } finally {
      bloqueo.current = false;
      setEnviando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={comun.fondo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[comun.pagina, { paddingBottom: 32 }]} keyboardShouldPersistTaps="handled">
        <Volver ocupado={enviando} />
        <Buscador ocupado={enviando} agregar={p => cambiar(p, (items.find(i => clave(i) === clave(p))?.cantidad ?? 0) + 1)} />
        {items.map(i => (
          <Tarjeta key={clave(i)}>
            <View style={comun.fila}>
              <Miniatura tipo={i.tipo} />
              <View style={comun.datos}>
                <Text style={comun.nombre}>{i.nombre}</Text>
                <Text style={comun.nota}>{i.tiendaNombre} · Precio unitario</Text>
                <Text style={comun.precio}>{pesos(i.precio)}</Text>
              </View>
            </View>
            <View style={comun.entre}>
              <View style={e.contador}>
                <Pressable accessibilityLabel={`Disminuir cantidad de ${i.nombre}`} accessibilityRole="button"
                  style={e.control} disabled={enviando || i.cantidad <= 1} onPress={() => cambiar(i, i.cantidad - 1)}>
                  <Ionicons name="remove" size={21} color={i.cantidad <= 1 ? colores.borde : colores.fondo} />
                </Pressable>
                <Text accessibilityLiveRegion="polite" style={e.cantidad}>{i.cantidad}</Text>
                <Pressable accessibilityLabel={`Aumentar cantidad de ${i.nombre}`} accessibilityRole="button"
                  style={e.control} disabled={enviando || i.cantidad >= MAX_CANTIDAD} onPress={() => cambiar(i, i.cantidad + 1)}>
                  <Ionicons name="add" size={21} color={i.cantidad >= MAX_CANTIDAD ? colores.borde : colores.fondo} />
                </Pressable>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${i.nombre}`} style={e.enlace} disabled={enviando}
                onPress={() => cambiar(i, 0)}>
                <Text style={e.accion}>Quitar</Text>
              </Pressable>
            </View>
          </Tarjeta>
        ))}
        <Tarjeta>
          <View style={comun.entre}>
            <Text style={comun.nombre}>Valor estimado total</Text>
            <Text style={comun.total}>{pesos(monto(items))}</Text>
          </View>
          <Text style={comun.nota}>{items.length ? 'El vendedor puede ajustar los precios al responder.' : 'Agrega un producto o servicio para empezar.'}</Text>
          {grupos.length > 1 && <Text style={comun.nota}>Se enviarán {grupos.length} solicitudes, una por tienda.</Text>}
          <AvisoError texto={exceso ? 'El total por tienda supera el límite permitido. Reduce las cantidades.' : error} />
          <Boton texto={enviando ? 'Enviando…' : 'Enviar solicitud de cotización'} onPress={enviar}
            deshabilitado={enviando || !items.length || exceso} />
        </Tarjeta>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const e = StyleSheet.create({
  accion: { color: colores.fondo, fontWeight: '700', fontSize: 15 },
  enlace: { minHeight: 44, justifyContent: 'center', paddingHorizontal: espacio.s },
  contador: { flexDirection: 'row', alignItems: 'center', borderRadius: radio, backgroundColor: colores.blanco, borderWidth: 1, borderColor: colores.primario },
  control: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  cantidad: { minWidth: 32, textAlign: 'center', fontWeight: '700', color: colores.fondo, fontSize: 16 },
});
