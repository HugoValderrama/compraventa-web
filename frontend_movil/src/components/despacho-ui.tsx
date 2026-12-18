import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Boton, Campo } from '@/components/base';
import { CampoFecha } from '@/components/campo-fecha';
import { HojaFormulario } from '@/components/hoja-formulario';
import { colores, espacio, radio } from '@/constants/tema';
import { PATRON_SEGUIMIENTO, TRANSPORTISTAS } from '@/constants/transportistas';
import type { Pedido } from '@/types';
import { sumarDias } from '@/utils/formato';

export type DatosDespacho = { empresa?: string; seguimiento?: string; fechaEstimada: string };

const fechaValida = (v: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [a, m, d] = v.split('-').map(Number);
  const f = new Date(a, m - 1, d);
  return f.getFullYear() === a && f.getMonth() === m - 1 && f.getDate() === d;
};

// modo "enviar": transportista y seguimiento obligatorios (solo si es despacho). modo "editar": datos opcionales.
export function HojaDespacho({ modo, pedido, onCerrar, onGuardar }: { modo: 'enviar' | 'editar'; pedido: Pedido; onCerrar: () => void; onGuardar: (d: DatosDespacho) => Promise<void> }) {
  const d = pedido.despacho;
  const conEnvio = d.tipo === 'despacho';
  const [empresa, setEmpresa] = useState(d.empresa ?? '');
  const [seguimiento, setSeguimiento] = useState(d.seguimiento ?? '');
  const [fecha, setFecha] = useState(d.fechaEstimada ?? sumarDias(3));
  const [errores, setErrores] = useState<{ empresa?: string; seguimiento?: string; fecha?: string }>({});
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');

  const guardar = async () => {
    if (guardando) return;
    const nuevos: typeof errores = {};
    const seg = seguimiento.trim();
    if (conEnvio && modo === 'enviar' && !empresa) nuevos.empresa = 'Selecciona un transportista.';
    if (conEnvio && modo === 'enviar' && !seg) nuevos.seguimiento = 'Ingresa el número de seguimiento.';
    else if (conEnvio && seg && !PATRON_SEGUIMIENTO.test(seg)) nuevos.seguimiento = 'Usa entre 6 y 30 letras, números o guiones.';
    if (!fechaValida(fecha)) nuevos.fecha = 'Ingresa una fecha válida.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setGuardando(true);
    setErrorGeneral('');
    try {
      await onGuardar({ empresa: conEnvio ? empresa || undefined : undefined, seguimiento: conEnvio ? seg || undefined : undefined, fechaEstimada: fecha });
    } catch (err) {
      setErrorGeneral(err instanceof Error ? err.message : 'No se pudo guardar. Intenta nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <HojaFormulario visible titulo={modo === 'enviar' ? 'Datos de despacho' : 'Editar datos de despacho'} onCerrar={onCerrar}>
      {conEnvio ? (
        <>
          <View style={{ gap: 6 }}>
            <Text>Transportista{modo === 'enviar' ? ' *' : ''}</Text>
            <View accessibilityRole="radiogroup" style={e.opciones}>
              {TRANSPORTISTAS.map((t) => {
                const activo = t === empresa;
                return (
                  <Pressable key={t} accessibilityRole="radio" accessibilityState={{ selected: activo }} onPress={() => { setEmpresa(t); setErrores((x) => ({ ...x, empresa: undefined })); }}
                    style={[e.opcion, activo && e.opcionActiva]}>
                    <Text style={[e.opcionTexto, activo && { color: colores.blanco }]}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>
            {errores.empresa ? <Text style={e.error}>{errores.empresa}</Text> : null}
          </View>
          <Campo etiqueta={`Número de seguimiento${modo === 'enviar' ? ' *' : ''}`} value={seguimiento} onChangeText={(t) => { setSeguimiento(t); setErrores((x) => ({ ...x, seguimiento: undefined })); }}
            placeholder="Ingresa el número de envío" autoCapitalize="characters" autoCorrect={false} maxLength={30} error={errores.seguimiento} />
        </>
      ) : null}
      <CampoFecha etiqueta="Entrega estimada" valor={fecha} onCambiar={(v) => { setFecha(v); setErrores((x) => ({ ...x, fecha: undefined })); }} error={errores.fecha} />
      {errorGeneral ? <Text accessibilityLiveRegion="polite" style={e.error}>{errorGeneral}</Text> : null}
      <Boton texto={guardando ? 'Guardando…' : modo === 'enviar' ? 'Marcar como enviado' : 'Guardar cambios'} onPress={guardar} deshabilitado={guardando} />
    </HojaFormulario>
  );
}

const MAX_MOTIVO = 200;

export function HojaCancelacion({ pedidoId, onCerrar, onEnviar }: { pedidoId: number; onCerrar: () => void; onEnviar: (motivo: string) => Promise<void> }) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    if (enviando) return;
    if (!motivo.trim()) { setError('Cuéntanos el motivo de la cancelación.'); return; }
    setEnviando(true);
    setError('');
    try {
      await onEnviar(motivo.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <HojaFormulario visible titulo="Solicitar cancelación" onCerrar={onCerrar}>
      <Text style={{ color: colores.textoSecundario }}>{`Se enviará la solicitud de cancelación del pedido #${pedidoId}. Esta acción no se puede deshacer.`}</Text>
      <View style={{ gap: 4 }}>
        <Text>Motivo *</Text>
        <TextInput accessibilityLabel="Motivo de la cancelación" multiline numberOfLines={4} maxLength={MAX_MOTIVO} value={motivo}
          onChangeText={(t) => { setMotivo(t); setError(''); }} placeholder="Ej.: no hay stock del producto" textAlignVertical="top" style={e.motivo} />
        <Text style={{ color: colores.textoSecundario, alignSelf: 'flex-end', fontSize: 12 }}>{`${motivo.length}/${MAX_MOTIVO}`}</Text>
        {error ? <Text accessibilityLiveRegion="polite" style={e.error}>{error}</Text> : null}
      </View>
      <Boton texto={enviando ? 'Enviando…' : 'Enviar solicitud'} onPress={enviar} deshabilitado={enviando} />
    </HojaFormulario>
  );
}

const e = StyleSheet.create({
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  opcion: { minHeight: 44, paddingHorizontal: espacio.l, borderRadius: radio, borderWidth: 1, borderColor: colores.primario, alignItems: 'center', justifyContent: 'center' },
  opcionActiva: { backgroundColor: colores.primario },
  opcionTexto: { color: colores.primario, fontWeight: '700' },
  error: { color: '#C62828' },
  motivo: { minHeight: 96, borderWidth: 1, borderColor: colores.borde, borderRadius: radio, padding: espacio.m, fontSize: 16, color: colores.texto },
});
