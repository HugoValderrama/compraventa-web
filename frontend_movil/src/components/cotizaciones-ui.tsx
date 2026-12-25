import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Tarjeta } from '@/components/base';
import { espacio, radio } from '@/constants/tema';

// Solo para los frames 14, 15, 16 y 31. Los indicadores conservan sus colores de estado.
export const colores = {
  fondo: '#3026A6',
  borde: '#B5B0B0',
  blanco: '#FFFFFF',
  texto: '#081A19',
  primario: '#62A7F5',
  rechazo: '#B42336',
} as const;

type PropsBoton = {
  texto: string;
  onPress: () => void;
  secundario?: boolean;
  rechazo?: boolean;
  deshabilitado?: boolean;
};

export function Boton({ texto, onPress, secundario, rechazo, deshabilitado = false }: PropsBoton) {
  const acento = rechazo ? colores.rechazo : colores.fondo;
  const tinta = deshabilitado ? colores.texto
  : rechazo ? colores.rechazo
  : secundario ? '#62a7f5'
  : '#FFFFFF';
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado} onPress={onPress}
      style={({ pressed }) => [
        e.boton,
        (secundario || rechazo) && e.contorno,
        rechazo && { borderColor: acento },
        pressed && { backgroundColor: acento, borderColor: acento },
        deshabilitado && { backgroundColor: colores.borde, borderColor: colores.borde },
      ]}>
      {({ pressed }) => (
        <Text style={[e.botonTexto, { color: pressed && !deshabilitado ? colores.blanco : tinta }]}>
          {texto}
        </Text>
      )}
    </Pressable>
  );
}

export function Miniatura({ tipo }: { tipo: 'producto' | 'servicio' }) {
  const producto = tipo === 'producto';
  return (
    <View style={e.miniatura} accessible accessibilityLabel={producto ? 'Producto' : 'Servicio'}>
      <Ionicons name={producto ? 'cube-outline' : 'construct-outline'} color={colores.texto} size={28} />
    </View>
  );
}

export function Volver({ ocupado }: { ocupado: boolean }) {
  return (
    <Pressable disabled={ocupado} onPress={() => router.navigate('/cotizaciones')} accessibilityRole="button" style={e.volver}>
      <Ionicons name="arrow-back" size={20} color={colores.blanco} />
      <Text style={e.volverTexto}>Mis cotizaciones</Text>
    </Pressable>
  );
}

export function AvisoError({ texto }: { texto: string }) {
  return texto ? <Text accessibilityRole="alert" style={e.error}>{texto}</Text> : null;
}

type PropsVacio = { titulo: string; descripcion: string; textoBoton?: string; onPress?: () => void };

export function EstadoVacio({ titulo, descripcion, textoBoton, onPress }: PropsVacio) {
  return (
    <Tarjeta>
      <Text accessibilityRole="header" style={comun.titulo}>{titulo}</Text>
      <Text style={comun.mensaje}>{descripcion}</Text>
      {textoBoton && onPress && <Boton texto={textoBoton} onPress={onPress} />}
    </Tarjeta>
  );
}

type PropsVentana = { titulo: string; onCerrar: () => void; children: ReactNode; hoja?: boolean };

// La confirmación del cliente se centra y el formulario de la tienda sube con el teclado.
export function Ventana({ titulo, onCerrar, children, hoja = false }: PropsVentana) {
  return (
    <Modal visible transparent animationType={hoja ? 'slide' : 'fade'} onRequestClose={onCerrar} statusBarTranslucent>
      <KeyboardAvoidingView enabled={hoja} behavior="padding" style={[e.ventana, hoja ? e.abajo : e.centro]}>
        {hoja && <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={onCerrar} />}
        <View accessibilityViewIsModal style={[e.panel, hoja ? e.hoja : e.dialogo]}>
          <View style={comun.fila}>
            <Text accessibilityRole="header" style={[comun.titulo, { flex: 1 }]}>{titulo}</Text>
            {hoja && (
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onCerrar} style={e.cerrar}>
                <Ionicons name="close" size={24} color={colores.texto} />
              </Pressable>
            )}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={hoja ? e.formulario : comun.seccion}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// El celeste lleva texto oscuro. Sobre una tarjeta blanca el importe se lee mejor en morado.
export const comun = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  pagina: { padding: espacio.l, gap: espacio.m, width: '100%', maxWidth: 650, alignSelf: 'center' },
  seccion: { gap: espacio.m },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  entre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  datos: { flex: 1, gap: 4, minWidth: 0 },
  titulo: { color: colores.texto, fontSize: 18, fontWeight: '700' },
  nombre: { color: colores.texto, fontSize: 16, fontWeight: '700' },
  nota: { color: colores.texto, fontSize: 13, lineHeight: 18 },
  mensaje: { color: colores.texto, fontSize: 15, lineHeight: 21 },
  precio: { color: colores.primario, fontSize: 16, fontWeight: '700' },
  total: { color: colores.primario, fontSize: 21, fontWeight: '700', fontVariant: ['tabular-nums'] },
  campo: { minHeight: 48, color: colores.texto, fontSize: 16, borderRadius: radio, borderColor: colores.borde,
    borderWidth: 1, paddingHorizontal: espacio.m, backgroundColor: colores.blanco },
  separador: { borderTopWidth: 1, borderColor: colores.borde, paddingTop: espacio.m },
});

const e = StyleSheet.create({
  boton: { minHeight: 48, borderRadius: radio, backgroundColor: colores.primario,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: espacio.l, paddingVertical: espacio.s },
  botonTexto: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  contorno: { backgroundColor: colores.blanco, borderWidth: 1, borderColor: colores.primario },
  miniatura: { width: 60, height: 60, borderRadius: radio, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colores.primario },
  volver: { minHeight: 44, marginVertical: -7, alignSelf: 'flex-start', flexDirection: 'row', gap: 7, alignItems: 'center' },
  volverTexto: { fontWeight: '600', color: colores.blanco, fontSize: 15 },
  error: { color: colores.rechazo, fontSize: 14, lineHeight: 20 },
  ventana: { flex: 1, backgroundColor: colores.texto + '80' },
  abajo: { justifyContent: 'flex-end' },
  centro: { justifyContent: 'center', alignItems: 'center', padding: espacio.l },
  panel: { width: '100%', backgroundColor: colores.blanco, gap: espacio.m, padding: espacio.l },
  hoja: { maxHeight: '88%', borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingBottom: 0 },
  formulario: { gap: espacio.m, paddingBottom: 24 },
  dialogo: { maxWidth: 420, maxHeight: '100%', borderRadius: 16 },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
