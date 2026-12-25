import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { Tarjeta } from '@/components/base';
import { AvisoError, Boton, EstadoVacio, Miniatura, Ventana, colores, comun } from '@/components/cotizaciones-ui';
import { espacio } from '@/constants/tema';
import { api, ApiError, USAR_API } from '@/services/api';
import { fechaCorta } from '@/utils/fecha-corta';
import { hoyISO, pesos, sumarDias } from '@/utils/formato';

type Tipo = 'producto' | 'servicio';
type Estado = 'Solicitada' | 'Respondida' | 'Aceptada por el cliente' |
  'Rechazada por el cliente' | 'Rechazada por la tienda' | 'Expirada';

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

const RUTA = '/api/cotizaciones-recibidas';
type Item = Cotizacion['items'][number];

const MAX_PRECIO = 2_000_000_000;
const MAX_TOTAL = 2_147_483_647;

const clave = (item: Pick<Item, 'tipo' | 'id'>) => `${item.tipo}-${item.id}`;
const numero = (id: number) => `COT ${String(id).padStart(3, '0')}`;
const total = (items: Item[]) => items.reduce((s, i) => s + i.cantidad * i.precioUnitario, 0);

function estadoActual(c: Cotizacion, hoy = hoyISO()): Estado {
  if ((c.estado === 'Solicitada' || c.estado === 'Respondida') && c.validez < hoy) return 'Expirada';
  return c.estado;
}

function entero(valor: string, maximo: number, minimo = 0) {
  return /^\d+$/.test(valor) && Number(valor) >= minimo && Number(valor) <= maximo;
}

const mensaje = (e: unknown) => e instanceof Error ? e.message : 'No se pudo completar la operación.';

async function leerDemo(): Promise<Cotizacion[]> {
  const guardadas = await AsyncStorage.getItem(CLAVE_DEMO);
  return guardadas ? JSON.parse(guardadas) : [];
}

function encontrar(lista: Cotizacion[], id: number) {
  const c = lista.find(item => item.id === id);
  if (!c) throw new Error('No se encontró la solicitud. Vuelve a Cotizaciones recibidas.');
  return c;
}

async function detalle(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Número de cotización inválido.');
  if (USAR_API) return api<Cotizacion>(`${RUTA}/${id}`);
  return encontrar(await leerDemo(), id);
}

function recibidas() {
  return USAR_API ? api<Cotizacion[]>(RUTA) : leerDemo();
}

// En modo de prueba el cliente y la tienda comparten la misma lista.
// Con la API, es el servidor quien limita la lista al emprendedor autenticado.
async function guardarSolicitud(vista: Cotizacion, oferta?: { items: Item[]; validezDias: number }) {
  const estado = estadoActual(vista);
  if (estado !== 'Solicitada' && !(oferta && estado === 'Respondida')) {
    throw new Error('La solicitud ya no admite esta acción.');
  }

  if (USAR_API) {
    if (oferta) {
      const items = oferta.items.map(({ tipo, id, precioUnitario }) => ({ tipo, id, precioUnitario }));
      return api<Cotizacion>(`${RUTA}/${vista.id}/responder`, {
        metodo: 'POST', cuerpo: { items, validezDias: oferta.validezDias },
      });
    }
    try {
      return await api<Cotizacion>(`${RUTA}/${vista.id}/rechazar`, { metodo: 'POST' });
    } catch (ex) {
      if (ex instanceof ApiError && (ex.status === 404 || ex.status === 405)) {
        throw new Error('No se guardó el rechazo. Verifica que la solicitud exista y que la API permita rechazarla.');
      }
      throw ex;
    }
  }

  const lista = await leerDemo();
  const actual = encontrar(lista, vista.id);
  if (estadoActual(actual) !== estado || actual.precio !== vista.precio || actual.validez !== vista.validez ||
      actual.items.length !== vista.items.length || actual.items.some((item, n) => {
        const anterior = vista.items[n];
        return clave(item) !== clave(anterior) || item.cantidad !== anterior.cantidad ||
          item.precioUnitario !== anterior.precioUnitario;
      })) {
    throw new Error('La solicitud cambió. Revisa los datos actualizados antes de continuar.');
  }

  if (oferta) {
    actual.estado = 'Respondida';
    actual.items = oferta.items;
    actual.precio = total(oferta.items);
    actual.validez = sumarDias(oferta.validezDias);
  } else {
    actual.estado = 'Rechazada por la tienda';
  }
  await AsyncStorage.setItem(CLAVE_DEMO, JSON.stringify(lista));
  return actual;
}

// Una respuesta de una pantalla anterior no debe reemplazar una lectura más reciente.
function useConsulta<T>(consultar: () => Promise<T>) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const generacion = useRef(0);

  const recargar = useCallback(async () => {
    const turno = ++generacion.current;
    setCargando(true);
    setError('');
    try {
      const valor = await consultar();
      if (turno === generacion.current) setDatos(valor);
    } catch (ex) {
      if (turno === generacion.current) { setDatos(null); setError(mensaje(ex)); }
    } finally {
      if (turno === generacion.current) setCargando(false);
    }
  }, [consultar]);

  useFocusEffect(useCallback(() => {
    void recargar();
    return () => { generacion.current++; };
  }, [recargar]));

  return { datos, cargando, error, recargar };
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

function Resumen({ c, abrir }: { c: Cotizacion; abrir: () => void }) {
  const primero = c.items[0];
  const estado = estadoActual(c);
  const pendiente = estado === 'Solicitada';
  const estimado = c.estado === 'Solicitada' || c.estado === 'Rechazada por la tienda';
  return (
    <Tarjeta>
      <View style={comun.entre}>
        <Indicador estado={estado} />
        <Text style={e.numero}>{numero(c.id)}</Text>
      </View>
      <View style={comun.fila}>
        {primero && <Miniatura tipo={primero.tipo} />}
        <View style={comun.datos}>
          <Text style={comun.nombre} numberOfLines={2}>
            {primero?.nombre ?? 'Cotización'}{c.items.length > 1 ? ` y ${c.items.length - 1} más` : ''}
          </Text>
          <Text style={comun.nota}>{c.clienteNombre} · {fechaCorta(c.fecha)}</Text>
          <Text style={comun.precio}>{estimado ? 'Estimado' : 'Total'}: {pesos(c.precio)}</Text>
        </View>
      </View>
      {pendiente && <Text style={comun.nota}>Plazo para responder: {fechaCorta(c.validez)}</Text>}
      {estado === 'Respondida' && <Text style={comun.nota}>Válida hasta el {fechaCorta(c.validez)}</Text>}
      <Boton texto={pendiente ? 'Revisar solicitud' : 'Ver detalle'} onPress={abrir} />
    </Tarjeta>
  );
}

export default function CotizacionesRecibidas() {
  const [id, setId] = useState<number | null>(null);
  const { datos, error, cargando, recargar } = useConsulta(recibidas);
  const [aviso, avisar] = useState('');

  useEffect(() => {
    if (!aviso) return;
    const fin = setTimeout(() => avisar(''), 2000);
    return () => clearTimeout(fin);
  }, [aviso]);

  const cerrar = () => {
    setId(null);
    void recargar();
  };

  return (
    <View style={comun.fondo}>
      <FlatList
        style={comun.fondo}
        contentContainerStyle={comun.pagina}
        data={datos ?? []}
        keyExtractor={c => String(c.id)}
        renderItem={({ item }) => <Resumen c={item} abrir={() => setId(item.id)} />}
        refreshing={cargando && datos !== null}
        onRefresh={recargar}
        ListEmptyComponent={
          cargando ? <ActivityIndicator color={colores.blanco} size="large" accessibilityLabel="Cargando solicitudes" /> :
          error ? <EstadoVacio titulo="No se pudieron cargar las solicitudes" descripcion={error}
            textoBoton="Reintentar" onPress={recargar} /> :
          <EstadoVacio titulo="Aún no recibes solicitudes"
            descripcion="Aquí podrás revisar y responder las solicitudes de tus clientes." />
        }
      />
      {id !== null && (
        <Solicitud id={id} cerrar={cerrar} guardar={texto => { cerrar(); avisar(texto); }} />
      )}
      {!!aviso && (
        <View pointerEvents="none" style={e.aviso} accessibilityLiveRegion="polite">
          <Text style={e.avisoTexto}>{aviso}</Text>
        </View>
      )}
    </View>
  );
}

function Solicitud({ id, cerrar, guardar }: { id: number; cerrar: () => void; guardar: (texto: string) => void }) {
  const consulta = useConsulta(useCallback(() => detalle(id), [id]));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const bloqueo = useRef(false);
  const c = consulta.datos;

  const ejecutar = async (operacion: () => Promise<Cotizacion>, exito: string) => {
    if (bloqueo.current) return;
    bloqueo.current = true;
    setOcupado(true);
    setError('');
    try {
      await operacion();
      guardar(exito);
    } catch (ex) {
      setError(mensaje(ex));
      await consulta.recargar();
    } finally {
      bloqueo.current = false;
      setOcupado(false);
    }
  };

  return (
    <Ventana hoja titulo={`Cotización ${numero(id)}`} onCerrar={() => { if (!bloqueo.current) cerrar(); }}>
      <AvisoError texto={error || consulta.error} />
      {consulta.cargando ? <ActivityIndicator accessibilityLabel="Cargando solicitud" /> : !c
        ? <Boton texto="Reintentar" onPress={consulta.recargar} />
        : <RespuestaTienda c={c} ocupado={ocupado} ejecutar={ejecutar} />}
    </Ventana>
  );
}

function RespuestaTienda({ c, ocupado, ejecutar }: {
  c: Cotizacion; ocupado: boolean;
  ejecutar: (operacion: () => Promise<Cotizacion>, exito: string) => void;
}) {
  const estado = estadoActual(c);
  const pendiente = estado === 'Solicitada';
  const [editar, setEditar] = useState(pendiente);
  const [confirmar, setConfirmar] = useState<'enviar' | 'rechazar' | null>(null);
  const [dias, setDias] = useState(() => {
    if (pendiente) return '15';
    const restantes = (Date.parse(c.validez) - Date.parse(hoyISO())) / 86400000;
    return String(Math.max(1, Math.min(90, restantes)));
  });
  const [precios, setPrecios] = useState<Record<string, string>>(() =>
    Object.fromEntries(c.items.map(i => [clave(i), String(i.precioUnitario)])));
  const items = c.items.map(i => ({ ...i, precioUnitario: Number(precios[clave(i)]) }));
  const valido = items.every(i => entero(precios[clave(i)], MAX_PRECIO));
  const monto = total(items);
  const diasValidos = entero(dias, 90, 1);
  const puedeEnviar = diasValidos && valido && monto <= MAX_TOTAL && items.length > 0;
  const bloqueado = ocupado || !!confirmar;

  const pedirConfirmacion = (accion: 'enviar' | 'rechazar') => {
    Keyboard.dismiss();
    setConfirmar(accion);
  };

  const enviar = () => {
    if (confirmar === 'rechazar' && pendiente) {
      ejecutar(() => guardarSolicitud(c), 'Solicitud rechazada');
    } else if (confirmar === 'enviar' && puedeEnviar) {
      ejecutar(() => guardarSolicitud(c, { items, validezDias: Number(dias) }),
        pendiente ? 'Respuesta enviada' : 'Respuesta actualizada');
    }
  };

  return (
    <View style={comun.seccion}>
      <View style={comun.entre}>
        <Text style={comun.nombre}>{c.clienteNombre}</Text>
        <Indicador estado={estado} />
      </View>
      <Text style={comun.nota}>{c.emprendedorNombre} · Solicitada el {fechaCorta(c.fecha)}</Text>
      {!editar || !(pendiente || estado === 'Respondida') ? (
        <>
          <Desglose cotizacion={c} />
          {estado === 'Expirada' && <Text style={comun.nota}>Venció el {fechaCorta(c.validez)}.</Text>}
          {estado === 'Respondida' && (
            <>
              <Text style={comun.nota}>Válida hasta el {fechaCorta(c.validez)}</Text>
              <Boton texto="Ajustar respuesta" onPress={() => setEditar(true)} />
            </>
          )}
        </>
      ) : (
        <>
          {pendiente && <Text style={comun.nota}>Responde antes de que termine el {fechaCorta(c.validez)}.</Text>}
          {c.items.map(i => {
            const k = clave(i);
            return (
              <View key={k} style={[comun.separador, { gap: 6 }]}>
                <Text style={comun.nombre}>{i.nombre}</Text>
                <Text style={comun.nota}>Cantidad: {i.cantidad} · Precio unitario en CLP</Text>
                <TextInput selectionColor={colores.primario} cursorColor={colores.fondo} accessibilityLabel={`Precio unitario de ${i.nombre}`} style={comun.campo}
                  keyboardType="number-pad" editable={!bloqueado} selectTextOnFocus
                  placeholder="Ej. 125000" value={precios[k]} onChangeText={v => setPrecios(anteriores => ({ ...anteriores, [k]: v }))} />
                {!entero(precios[k], MAX_PRECIO) && <AvisoError texto="Ingresa un entero de 0 a 2.000.000.000, sin puntos." />}
              </View>
            );
          })}
          <Text style={comun.nombre}>Vigencia de la oferta en días</Text>
          <TextInput selectionColor={colores.primario} cursorColor={colores.fondo} accessibilityLabel="Días de vigencia" style={comun.campo} keyboardType="number-pad"
            value={dias} onChangeText={setDias} editable={!bloqueado} selectTextOnFocus />
          {diasValidos ? <Text style={comun.nota}>Válida hasta el {fechaCorta(sumarDias(Number(dias)))}</Text>
            : <AvisoError texto="Ingresa entre 1 y 90 días." />}
          <View style={[comun.entre, comun.separador]}>
            <Text style={comun.nombre}>Total cotizado</Text>
            <Text style={comun.total}>{valido ? pesos(monto) : '—'}</Text>
          </View>
          {valido && monto > MAX_TOTAL && <AvisoError texto="El total supera el límite permitido." />}
          {confirmar ? (
            <>
              <Text accessibilityRole="alert" style={comun.nombre}>
                {confirmar === 'rechazar' ? '¿Rechazar esta solicitud? No podrás responderla después.'
                  : `¿Enviar la oferta por ${pesos(monto)} con ${dias} ${dias === '1' ? 'día' : 'días'} de vigencia?`}
              </Text>
              <Boton texto={ocupado ? 'Guardando…' : confirmar === 'rechazar' ? 'Confirmar rechazo' : 'Confirmar envío'}
                rechazo={confirmar === 'rechazar'} deshabilitado={ocupado} onPress={enviar} />
              <Boton texto="Volver" secundario deshabilitado={ocupado} onPress={() => setConfirmar(null)} />
            </>
          ) : (
            <>
              <Boton texto={pendiente ? 'Enviar respuesta' : 'Actualizar respuesta'} deshabilitado={!puedeEnviar || ocupado}
                onPress={() => pedirConfirmacion('enviar')} />
              {pendiente && <Boton rechazo texto="Rechazar solicitud" deshabilitado={ocupado} onPress={() => pedirConfirmacion('rechazar')} />}
            </>
          )}
        </>
      )}
    </View>
  );
}

const e = StyleSheet.create({
  indicador: { flexDirection: 'row', gap: 6, alignItems: 'center', flexShrink: 1 },
  aviso: { position: 'absolute', bottom: 24, alignSelf: 'center', backgroundColor: colores.texto,
    paddingHorizontal: espacio.l, paddingVertical: espacio.m, borderRadius: 10 },
  avisoTexto: { color: colores.blanco, fontWeight: '600' },
  numero: { color: colores.texto, fontWeight: '600', fontSize: 13 },
});
