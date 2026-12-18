import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colores, espacio } from '@/constants/tema';

// Hoja inferior para formularios: sube con el teclado (la HojaInferior base no lo hace).
export function HojaFormulario({ visible, titulo, onCerrar, children }: { visible: boolean; titulo: string; onCerrar: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={e.contenedor}>
        <Pressable accessibilityLabel="Cerrar" style={e.velo} onPress={onCerrar} />
        <View style={e.hoja}>
          <View style={e.cabecera}>
            <Text accessibilityRole="header" style={e.titulo}>{titulo}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onCerrar} style={e.cerrar}>
              <Ionicons name="close" size={24} color={colores.texto} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: espacio.m, paddingBottom: 24 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const e = StyleSheet.create({
  contenedor: { flex: 1, justifyContent: 'flex-end' },
  velo: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  hoja: { backgroundColor: colores.blanco, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: espacio.l, maxHeight: '88%' },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: espacio.m },
  titulo: { flex: 1, fontSize: 18, fontWeight: '700', color: colores.texto },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
