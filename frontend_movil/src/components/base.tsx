import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colores, espacio, radio } from '@/constants/tema';

export function Boton({ texto, onPress, secundario, deshabilitado }: { texto: string; onPress: () => void; secundario?: boolean; deshabilitado?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={deshabilitado} onPress={onPress}
      style={[e.boton, secundario && e.secundario, deshabilitado && { opacity: 0.5 }]}>
      <Text style={[e.botonTexto, secundario && { color: colores.primario }]}>{texto}</Text>
    </Pressable>
  );
}

export const Tarjeta = ({ children }: { children: ReactNode }) => <View style={e.tarjeta}>{children}</View>;

export function Campo({ etiqueta, error, ...props }: TextInputProps & { etiqueta: string; error?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text>{etiqueta}</Text>
      <TextInput accessibilityLabel={etiqueta} style={e.campo} {...props} />
      {error ? <Text style={{ color: '#C62828' }}>{error}</Text> : null}
    </View>
  );
}

export function HojaInferior({ visible, onCerrar, children }: { visible: boolean; onCerrar: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar}>
      <Pressable style={e.velo} onPress={onCerrar} accessibilityLabel="Cerrar" />
      <View style={e.hoja}>{children}</View>
    </Modal>
  );
}

const e = StyleSheet.create({
  boton: { minHeight: 48, borderRadius: radio, backgroundColor: colores.primario, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espacio.l },
  secundario: { backgroundColor: colores.blanco, borderWidth: 1, borderColor: colores.primario },
  botonTexto: { color: colores.blanco, fontWeight: '700', fontSize: 16 },
  tarjeta: { backgroundColor: colores.blanco, borderRadius: 16, padding: espacio.l, gap: espacio.m },
  campo: { minHeight: 48, borderWidth: 1, borderColor: colores.borde, borderRadius: radio, paddingHorizontal: espacio.m },
  velo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  hoja: { backgroundColor: colores.blanco, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: espacio.l, paddingBottom: 32, gap: espacio.m },
});
