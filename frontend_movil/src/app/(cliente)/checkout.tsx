import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, Campo, HojaInferior, Tarjeta } from '@/components/base';
import { colores, espacio, radio } from '@/constants/tema';
import { useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import { comprar, costoEnvio } from '@/services/carrito';
import { obtenerDirecciones } from '@/services/direcciones';
import { createOrder } from '@/services/pedidos';
import type { Direccion } from '@/types';
import { formatearFecha, hoyISO, pesos, sumarDias } from '@/utils/formato';

const DESPACHO = 3000;
const regiones = ['Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo', 'Valparaíso', 'Metropolitana', 'O’Higgins', 'Maule', 'Ñuble', 'Biobío', 'La Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes'];
const pasos = ['Dirección', 'Pago', 'Confirmación'];
const camposDireccion = [
  ['nombre', 'Nombre completo'], ['telefono', 'Teléfono'], ['calle', 'Dirección (calle y número)'],
  ['ciudad', 'Ciudad'], ['region', 'Región/Estado'], ['postal', 'Cód. postal'],
] as const;

const Fila = ({ a, b, fuerte }: { a: string; b: string; fuerte?: boolean }) => (
  <View style={e.entre}>
    <Text style={fuerte ? e.titulo : e.gris}>{a}</Text>
    <Text style={fuerte ? [e.titulo, e.azul] : undefined}>{b}</Text>
  </View>
);

function Opcion({ activa, titulo, detalle, onPress }: { activa: boolean; titulo: string; detalle?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: activa }} onPress={onPress} style={[e.opcion, activa && e.opcionActiva]}>
      <Text style={e.negrita}>{activa ? '◉' : '○'}  {titulo}</Text>
      {detalle ? <Text style={e.gris}>{detalle}</Text> : null}
    </Pressable>
  );
}

export default function Checkout() {
  const { items, setItems, usuario, recargarCarrito } = useApp();
  const [paso, setPaso] = useState(0);
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);
  const [elegida, setElegida] = useState(1);
  const [nueva, setNueva] = useState<Record<string, string> | null>(null);
  const [verRegiones, setVerRegiones] = useState(false);
  const [predeterminada, setPredeterminada] = useState(false);
  const [metodo, setMetodo] = useState<'tarjeta' | 'transferencia'>('tarjeta');
  const [tarjeta, setTarjeta] = useState({ numero: '', expira: '', cvv: '' });
  const [error, setError] = useState('');
  const [envio, setEnvio] = useState(USAR_API ? 0 : DESPACHO);
  const [tipoTarjeta, setTipoTarjeta] = useState<'Crédito' | 'Débito'>('Débito');
  const [codigo, setCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [orden, setOrden] = useState<{ id: number; total: number } | null>(null);

  useFocusEffect(useCallback(() => {
    if (!USAR_API) return;
    const fallo = (e: any) => setError(e.message);
    setError('');
    recargarCarrito().catch(fallo);
    costoEnvio().then(setEnvio).catch(fallo);
    obtenerDirecciones().then((lista) => {
      setDirecciones(lista.map((d) => ({ id: d.id, nombre: d.alias || d.comuna, calle: `${d.calle} ${d.numero}, ${d.comuna}` })));
      setElegida((actual) => (lista.some((d) => d.id === actual) ? actual : lista[0]?.id ?? 0));
    }).catch(fallo);
  }, [recargarCarrito]));

  useEffect(() => {
    if (USAR_API) return;
    (async () => {
      const base: typeof direcciones = [];
      try {
        const guardado = await AsyncStorage.getItem('direcciones');
        const { lista, preferida } = guardado ? JSON.parse(guardado) : { lista: base, preferida: base[0]?.id };
        setDirecciones(lista);
        setElegida(preferida);
      } catch {
        setDirecciones(base);
      }
    })();
  }, []);

  const productos = items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const total = productos + envio;
  const calle = direcciones.find((d) => d.id === elegida)?.calle ?? '';

  const guardarDireccion = () => {
    if (camposDireccion.some(([k]) => !nueva?.[k]?.trim())) return setError('Completa todos los campos');
    const id = Date.now();
    const direccion = { id, nombre: nueva!.nombre, calle: `${nueva!.calle}, ${nueva!.ciudad}` };
    const lista = [...direcciones, direccion];
    const preferida = predeterminada ? id : direcciones[0]?.id ?? id;
    // La predeterminada queda primera: así se elige sola la próxima vez.
    lista.sort((a, b) => Number(b.id === preferida) - Number(a.id === preferida));
    setDirecciones(lista);
    AsyncStorage.setItem('direcciones', JSON.stringify({ lista, preferida })).catch(() => {});
    setPredeterminada(false);
    setElegida(id);
    setNueva(null);
    setError('');
  };

  const pagar = async () => {
    const valida = tarjeta.numero.replace(/\s/g, '').length >= 13 && /^(0[1-9]|1[0-2])\/\d{2}$/.test(tarjeta.expira) && /^\d{3,4}$/.test(tarjeta.cvv);
    if (metodo === 'tarjeta' && !valida) return setError('Revisa los datos de la tarjeta (expiración MM/AA)');
    if (metodo === 'transferencia' && USAR_API && !/^[A-Za-z0-9-]{6,30}$/.test(codigo.trim()))
      return setError('Ingresa el código de la transferencia (6 a 30 letras o números)');
    setError('');
    setEnviando(true);
    try {
      if (USAR_API) {
        const digitos = tarjeta.numero.replace(/\D/g, '');
        // Solo viajan los 6 primeros y 4 últimos dígitos; nunca el número completo ni el CVV.
        const r = await comprar(metodo === 'tarjeta'
          ? { tipo: tipoTarjeta, nombre: digitos.startsWith('4') ? 'Visa' : digitos.startsWith('5') ? 'Mastercard' : 'Tarjeta', bin: digitos.slice(0, 6), ultimosDigitos: digitos.slice(-4) }
          : { tipo: 'Transferencia', nombre: 'Transferencia bancaria', codigoTransferencia: codigo.trim() }, elegida);
        setOrden({ id: r.ventas[0].idVenta, total: r.ventas.reduce((s, v) => s + v.totalAPagar, 0) });
        setPaso(2);
        recargarCarrito().catch(() => {});
        return;
      }
      // Los datos de la tarjeta no se guardan ni se envían.
      const pedido = await createOrder({
        fecha: hoyISO(), cliente: usuario?.nombre ?? '', estado: 'Recibido', envio: DESPACHO,
        tienda: [...new Set(items.map((i) => i.tienda))].join(', '),
        items: items.map((i) => ({ productoId: i.id, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio })),
        despacho: { tipo: 'despacho', direccion: calle, fechaEstimada: sumarDias(3) },
      });
      setOrden({ id: pedido.id, total });
      setItems([]);
      setPaso(2);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo realizar el pedido. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const salir = (ruta: '/' | `/compras/${number}`) => {
    setOrden(null);
    setPaso(0);
    setTarjeta({ numero: '', expira: '', cvv: '' });
    router.replace(ruta);
  };

  const resumen = (
    <Tarjeta>
      <Text style={e.titulo}>Resumen de compra</Text>
      {items.map((i) => (
        <View key={i.id} style={e.producto}>
          <View style={e.foto}>
            <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={e.negrita}>{i.nombre}</Text>
            <Text style={e.gris}>Cant: {i.cantidad}</Text>
            <Text style={[e.negrita, e.azul]}>{pesos(i.precio)}</Text>
          </View>
        </View>
      ))}
      <Fila a="Productos" b={pesos(productos)} />
      <Fila a="Despacho" b={pesos(envio)} />
      <Fila a="Total" b={pesos(total)} fuerte />
    </Tarjeta>
  );
  const aviso = error ? <Text style={e.error}>{error}</Text> : null;

  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled">
      <Tabs.Screen options={{ title: nueva ? 'Nueva dirección' : 'Finalizar compra' }} />
      {nueva ? (
        <Tarjeta>
          {camposDireccion.map(([k, etiqueta]) =>
            k === 'region' ? (
              <View key={k} style={{ gap: 4 }}>
                <Text>{etiqueta}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Elegir región" style={e.selector} onPress={() => setVerRegiones(true)}>
                  <Text style={!nueva.region && e.gris}>{nueva.region || 'Selecciona una región'}</Text>
                  <Ionicons name="chevron-down" size={18} color={colores.textoSecundario} />
                </Pressable>
              </View>
            ) : (
              <Campo key={k} etiqueta={etiqueta} value={nueva[k] ?? ''} onChangeText={(v) => setNueva({ ...nueva, [k]: v })}
                keyboardType={k === 'telefono' ? 'phone-pad' : k === 'postal' ? 'number-pad' : 'default'} />
            ),
          )}
          <HojaInferior visible={verRegiones} onCerrar={() => setVerRegiones(false)}>
            <Text style={e.titulo}>Región</Text>
            <ScrollView style={{ maxHeight: 360 }}>
              {regiones.map((region) => (
                <Pressable key={region} accessibilityRole="button" style={e.item}
                  onPress={() => { setNueva({ ...nueva, region }); setVerRegiones(false); }}>
                  <Text style={nueva.region === region && e.negritaAzul}>{region}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </HojaInferior>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: predeterminada }} onPress={() => setPredeterminada(!predeterminada)} style={e.tactil}>
            <Text>{predeterminada ? '☑' : '☐'}  Guardar como dirección predeterminada</Text>
          </Pressable>
          {aviso}
          <Boton texto="Guardar dirección" onPress={guardarDireccion} />
          <Boton texto="Cancelar" secundario onPress={() => { setNueva(null); setError(''); }} />
        </Tarjeta>
      ) : !orden && items.length === 0 ? (
        <Tarjeta>
          <Text style={e.titulo}>Tu carrito está vacío</Text>
          <Boton texto="Volver al carrito" onPress={() => router.replace('/carrito')} />
        </Tarjeta>
      ) : (
        <>
          <View style={e.pasos}>
            {pasos.map((p, i) => (
              <Text key={p} style={[e.gris, i <= paso && e.azul, i === paso && e.negritaAzul]}>
                {i < paso ? '✓' : `${i + 1}.`} {p}
              </Text>
            ))}
          </View>
          {paso === 0 && (
            <>
              <Tarjeta>
                <Text style={e.titulo}>Dirección de envío</Text>
                {direcciones.map((d) => (
                  <Opcion key={d.id} activa={d.id === elegida} titulo={d.nombre} detalle={d.calle} onPress={() => setElegida(d.id)} />
                ))}
                <Pressable accessibilityRole="button" style={e.tactil} onPress={() => (USAR_API ? router.push('/direccion-form') : setNueva({}))}>
                  <Text style={e.negritaAzul}>+  Agregar nueva dirección</Text>
                </Pressable>
              </Tarjeta>
              {resumen}
              <Boton texto="Continuar al pago" deshabilitado={!calle} onPress={() => setPaso(1)} />
              <Boton texto="Volver al carrito" secundario onPress={() => router.replace('/carrito')} />
            </>
          )}
          {paso === 1 && (
            <>
              <Tarjeta>
                <Text style={e.negrita}>Despacho a: {calle}</Text>
                <Pressable accessibilityRole="button" style={e.tactil} onPress={() => setPaso(0)}>
                  <Text style={e.negritaAzul}>Editar</Text>
                </Pressable>
              </Tarjeta>
              <Tarjeta>
                <Text style={e.titulo}>Método de pago</Text>
                <Opcion activa={metodo === 'tarjeta'} titulo="Tarjeta de crédito o débito" onPress={() => setMetodo('tarjeta')} />
                {metodo === 'tarjeta' && (
                  <>
                    {(['Débito', 'Crédito'] as const).map((t) => (
                      <Opcion key={t} activa={tipoTarjeta === t} titulo={t} onPress={() => setTipoTarjeta(t)} />
                    ))}
                    <Campo etiqueta="Número de tarjeta" placeholder="•••• •••• •••• XXXX" keyboardType="number-pad" maxLength={23}
                      value={tarjeta.numero} onChangeText={(numero) => setTarjeta({ ...tarjeta, numero })} />
                    <Campo etiqueta="Expiración" placeholder="MM/AA" maxLength={5}
                      value={tarjeta.expira} keyboardType="number-pad"
                      onChangeText={(v) => {
                        const n = v.replace(/\D/g, '').slice(0, 4);
                        setTarjeta({ ...tarjeta, expira: n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n });
                      }} />
                    <Campo etiqueta="CVV" placeholder="•••" keyboardType="number-pad" maxLength={4} secureTextEntry
                      value={tarjeta.cvv} onChangeText={(cvv) => setTarjeta({ ...tarjeta, cvv })} />
                  </>
                )}
                <Opcion activa={metodo === 'transferencia'} titulo="Transferencia bancaria (Khipu / Webpay)" onPress={() => setMetodo('transferencia')} />
                {metodo === 'transferencia' && (
                  <Campo etiqueta="Código de la transferencia" value={codigo} onChangeText={setCodigo} maxLength={30} />
                )}
              </Tarjeta>
              {resumen}
              {aviso}
              <Boton texto={`Pagar ahora (${pesos(total)})`} deshabilitado={enviando} onPress={pagar} />
              <Boton texto="Volver a dirección" secundario onPress={() => setPaso(0)} />
            </>
          )}
          {paso === 2 && orden && (
            <Tarjeta>
              <Text style={e.check}>✓</Text>
              <Text style={[e.titulo, e.centro]}>¡Pedido realizado con éxito!</Text>
              <Text style={[e.gris, e.centro]}>Tu pedido ha sido confirmado. Te enviamos un correo con los detalles de tu compra.</Text>
              <Text style={[e.negritaAzul, e.centro]}>Número de orden: #{orden.id}</Text>
              <Fila a="Fecha" b={formatearFecha(hoyISO())} />
              <Fila a="Entrega estimada" b={formatearFecha(sumarDias(3))} />
              <Fila a="Total pagado" b={pesos(orden.total)} />
              <Boton texto="Ver estado del pedido" onPress={() => salir(`/compras/${orden.id}`)} />
              <Boton texto="Volver a la tienda" secundario onPress={() => salir('/')} />
            </Tarjeta>
          )}
        </>
      )}
    </ScrollView>
  );
}

const e = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: espacio.l, gap: espacio.m },
  pasos: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: colores.blanco, borderRadius: radio, padding: espacio.m },
  entre: { flexDirection: 'row', justifyContent: 'space-between' },
  titulo: { fontSize: 18, fontWeight: '700', color: colores.texto },
  negrita: { fontWeight: '700', color: colores.texto },
  negritaAzul: { fontWeight: '700', color: colores.primario },
  gris: { color: colores.textoSecundario },
  azul: { color: colores.primario },
  centro: { textAlign: 'center' },
  check: { fontSize: 56, color: '#1E8E4A', textAlign: 'center' },
  error: { backgroundColor: colores.blanco, color: '#C62828', padding: espacio.m, borderRadius: radio },
  selector: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: colores.borde, borderRadius: radio, paddingHorizontal: espacio.m },
  item: { minHeight: 44, justifyContent: 'center' },
  producto: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  foto: { width: 72, height: 72, borderRadius: radio, backgroundColor: colores.borde, alignItems: 'center', justifyContent: 'center' },
  tactil: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  opcion: { borderWidth: 1, borderColor: colores.borde, borderRadius: radio, padding: espacio.m, gap: 4 },
  opcionActiva: { borderColor: colores.primario, backgroundColor: '#E6F3FF' },
});
