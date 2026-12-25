import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Tarjeta } from '@/components/base';
import { AvisoError, Boton, EstadoVacio, Miniatura, Ventana, Volver, colores, comun } from '@/components/cotizaciones-ui';
import { api, ApiError, USAR_API } from '@/services/api';
import { fechaCorta } from '@/utils/fecha-corta';
import { hoyISO, pesos } from '@/utils/formato';

type Tipo = 'producto' | 'servicio';
type Estado = 'Solicitada' | 'Respondida' | 'Aceptada por el cliente' |
  'Rechazada por el cliente' | 'Rechazada por la tienda' | 'Expirada';

type Accion = 'aceptar' | 'rechazar';
type Cotizacion = {
  id: number;
  estado: Estado;
  fecha: string;
  validez: string;
  emprendedorNombre: string;
  clienteNombre: string;
  precio: number;
  items: {
    tipo: Tipo;
    id: number;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
  }[];
};

// En modo de prueba, los dos roles del teléfono comparten las cotizaciones.
const CLAVE_DEMO = 'laguito.cotizaciones.demo.v1';

const numero = (id: number) => `COT ${String(id).padStart(3, '0')}`;
const mensaje = (ex: unknown) => ex instanceof Error ? ex.message : 'No se pudo cargar la cotización.';

function estadoActual(c: Cotizacion, hoy = hoyISO()): Estado {
  if ((c.estado === 'Solicitada' || c.estado === 'Respondida') && c.validez < hoy) return 'Expirada';
  return c.estado;
}

function plazo(validez: string, hoy = hoyISO()) {
  // Solo fechas ISO sin hora: el cambio de horario de verano no altera la diferencia.
  const dias = Math.round((Date.parse(validez) - Date.parse(hoy)) / 86400000);
  if (dias < 0) return 'Plazo vencido';
  if (dias === 0) return 'Vence hoy';
  return dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`;
}

async function leerDemo(): Promise<Cotizacion[]> {
  const guardadas = await AsyncStorage.getItem(CLAVE_DEMO);
  return guardadas ? JSON.parse(guardadas) : [];
}

function encontrar(lista: Cotizacion[], id: number) {
  const c = lista.find(item => item.id === id);
  if (!c) throw new Error('No se encontró la cotización. Vuelve a Mis cotizaciones.');
  return c;
}

async function detalle(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Número de cotización inválido.');
  if (USAR_API) return api<Cotizacion>(`/api/cotizaciones/${id}`);
  return encontrar(await leerDemo(), id);
}

async function decidir(oferta: Cotizacion, accion: Accion) {
  if (estadoActual(oferta) !== 'Respondida') throw new Error('La oferta ya no está vigente.');

  if (USAR_API) {
    const control = `precioEsperado=${oferta.precio}&validezEsperada=${encodeURIComponent(oferta.validez)}`;
    try {
      return await api<Cotizacion>(`/api/cotizaciones/${oferta.id}/${accion}?${control}`, { metodo: 'POST' });
    } catch (ex) {
      if (accion === 'rechazar' && ex instanceof ApiError && (ex.status === 404 || ex.status === 405)) {
        throw new Error('No se pudo registrar el rechazo. Comprueba que la cotización exista y que la API admita rechazos.');
      }
      throw ex;
    }
  }

  // Releer al confirmar evita decidir sobre el importe anterior a un ajuste.
  const lista = await leerDemo();
  const actual = encontrar(lista, oferta.id);
  if (estadoActual(actual) !== 'Respondida') throw new Error('Esta cotización ya no admite decisiones.');
  if (actual.precio !== oferta.precio || actual.validez !== oferta.validez) {
    throw new Error('La tienda modificó su oferta. Revisa el precio y la vigencia antes de confirmar.');
  }
  actual.estado = accion === 'aceptar' ? 'Aceptada por el cliente' : 'Rechazada por el cliente';
  await AsyncStorage.setItem(CLAVE_DEMO, JSON.stringify(lista));
  return actual;
}

const estados: Record<Estado, [string, string]> = {
  Solicitada: ['Pendiente de respuesta', '#815000'],
  Respondida: ['Respondida', '#067240'],
  'Aceptada por el cliente': ['Aceptada', '#067240'],
  'Rechazada por el cliente': ['Rechazada por el cliente', '#B42336'],
  'Rechazada por la tienda': ['Rechazada por la tienda', '#B42336'],
  Expirada: ['Vencida', '#596273'],
};

function Indicador({ estado }: { estado: Estado }) {
  const [etiqueta, color] = estados[estado] ?? [estado, colores.texto];
  return (
    <View style={e.indicador}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={{ color, fontWeight: '700', fontSize: 13, flexShrink: 1 }}>{etiqueta}</Text>
    </View>
  );
}

function Desglose({ cotizacion: c }: { cotizacion: Cotizacion }) {
  const estimado = c.estado === 'Solicitada' || c.estado === 'Rechazada por la tienda';
  return (
    <Tarjeta>
      <Text accessibilityRole="header" style={comun.titulo}>{estimado ? 'Ítems solicitados' : 'Ítems cotizados'}</Text>
      {c.items.map(i => (
        <View key={`${i.tipo}-${i.id}`} style={comun.fila}>
          <Miniatura tipo={i.tipo} />
          <View style={comun.datos}>
            <Text style={comun.nombre}>{i.nombre}</Text>
            <Text style={comun.nota}>Cantidad: {i.cantidad}</Text>
            <Text style={comun.precio}>{pesos(i.precioUnitario)} c/u</Text>
          </View>
        </View>
      ))}
      <View style={[comun.entre, comun.separador]}>
        <Text style={comun.titulo}>{estimado ? 'Total estimado' : 'Total cotizado'}</Text>
        <Text style={comun.total}>{pesos(c.precio)}</Text>
      </View>
    </Tarjeta>
  );
}

export default function DetalleCotizacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Detalle key={id} id={Number(id)} />;
}

function Detalle({ id }: { id: number }) {
  const [c, setCotizacion] = useState<Cotizacion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const bloqueo = useRef(false);
  const lectura = useRef(0);

  const recargar = useCallback(async (aviso = '') => {
    const turno = ++lectura.current;
    setCargando(true);
    setError(aviso);
    try {
      const datos = await detalle(id);
      if (turno === lectura.current) setCotizacion(datos);
    } catch (ex) {
      if (turno !== lectura.current) return;
      setCotizacion(null);
      setError(mensaje(ex));
    } finally {
      if (turno === lectura.current) setCargando(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => {
    void recargar();
    return () => { lectura.current++; };
  }, [recargar]));

  const confirmar = async () => {
    if (!accion || !c || bloqueo.current || cargando) return;
    bloqueo.current = true;
    setGuardando(true);
    setError('');
    try {
      const actualizada = await decidir(c, accion);
      lectura.current++;
      setCotizacion(actualizada);
      setCargando(false);
    } catch (ex) {
      await recargar(mensaje(ex));
    } finally {
      setAccion(null);
      setGuardando(false);
      bloqueo.current = false;
    }
  };

  const estado = c && estadoActual(c);
  const aceptar = accion === 'aceptar';
  const cancelar = () => { if (!guardando) setAccion(null); };
  return (
    <ScrollView style={comun.fondo} contentContainerStyle={[comun.pagina, { paddingBottom: 32 }]}
      refreshControl={<RefreshControl tintColor={colores.blanco} colors={[colores.fondo]} progressBackgroundColor={colores.blanco} refreshing={cargando && !!c}
        enabled={!guardando && !accion} onRefresh={() => { if (!guardando && !accion) void recargar(); }} />}>
      <Volver ocupado={guardando} />
      {!c ? (cargando ? <ActivityIndicator color={colores.blanco} size="large" /> :
        <EstadoVacio titulo="No se pudo abrir la cotización" descripcion={error} textoBoton="Reintentar" onPress={() => void recargar()} />)
        : (
          <>
            <Tarjeta>
              <View style={comun.entre}>
                <Text accessibilityRole="header" style={comun.titulo}>Cotización {numero(c.id)}</Text>
                <Indicador estado={estadoActual(c)} />
              </View>
              <Text style={comun.nota}>{c.emprendedorNombre} · Solicitada el {fechaCorta(c.fecha)}</Text>
            </Tarjeta>
            <Desglose cotizacion={c} />
            <Tarjeta>
              {estado === 'Respondida' ? (
                <>
                  <Text style={comun.nombre}>Válida hasta el {fechaCorta(c.validez)}</Text>
                  <Text style={comun.precio}>{plazo(c.validez)}</Text>
                  <Boton texto="Aceptar cotización" deshabilitado={guardando || cargando} onPress={() => setAccion('aceptar')} />
                  <Boton rechazo texto="Rechazar cotización" deshabilitado={guardando || cargando} onPress={() => setAccion('rechazar')} />
                  <Text style={comun.nota}>Una vez que confirmes tu decisión, no podrás cambiarla.</Text>
                </>
              ) : (
                <Text accessibilityLiveRegion="polite" style={comun.nombre}>
                  {estado === 'Solicitada' && `La tienda puede responder hasta el ${fechaCorta(c.validez)}.`}
                  {estado === 'Expirada' && `La cotización venció el ${fechaCorta(c.validez)}.`}
                  {estado === 'Aceptada por el cliente' && 'Aceptaste esta cotización.'}
                  {estado === 'Rechazada por el cliente' && 'Rechazaste esta cotización.'}
                  {estado === 'Rechazada por la tienda' && 'La tienda rechazó tu solicitud.'}
                </Text>
              )}
              <AvisoError texto={error} />
            </Tarjeta>
            {accion && (
              <Ventana titulo={aceptar ? '¿Aceptar esta cotización?' : '¿Rechazar esta cotización?'} onCerrar={cancelar}>
                <Text style={comun.mensaje}>
                  {numero(c.id)} de {c.emprendedorNombre} por {pesos(c.precio)}. Esta decisión es definitiva.
                </Text>
                <View style={comun.fila}>
                  <View style={{ flex: 1 }}>
                    <Boton texto="Volver" secundario onPress={cancelar} deshabilitado={guardando} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Boton texto={guardando ? 'Guardando…' : aceptar ? 'Aceptar' : 'Rechazar'}
                      rechazo={!aceptar} onPress={confirmar} deshabilitado={guardando} />
                  </View>
                </View>
              </Ventana>
            )}
          </>
        )}
    </ScrollView>
  );
}

const e = StyleSheet.create({
  indicador: { flexDirection: 'row', gap: 6, alignItems: 'center', flexShrink: 1 },
});
