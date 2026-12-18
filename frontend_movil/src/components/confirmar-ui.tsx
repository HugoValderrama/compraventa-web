import { Modal, StyleSheet, Text, View } from 'react-native';
import { Boton } from '@/components/base';
import { colores, espacio } from '@/constants/tema';

export function ConfirmarAccion({ visible, titulo, mensaje, textoConfirmar = 'Confirmar', ocupado, onConfirmar, onCancelar }: {
  visible: boolean; titulo: string; mensaje: string; textoConfirmar?: string; ocupado?: boolean; onConfirmar: () => void; onCancelar: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar} statusBarTranslucent>
      <View style={e.velo}>
        <View accessibilityViewIsModal style={e.caja}>
          <Text accessibilityRole="header" style={e.titulo}>{titulo}</Text>
          <Text style={e.mensaje}>{mensaje}</Text>
          <View style={e.acciones}>
            <View style={{ flex: 1 }}><Boton texto="Volver" secundario onPress={onCancelar} deshabilitado={ocupado} /></View>
            <View style={{ flex: 1 }}><Boton texto={ocupado ? 'Guardando…' : textoConfirmar} onPress={onConfirmar} deshabilitado={ocupado} /></View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const e = StyleSheet.create({
  velo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: espacio.l },
  caja: { width: '100%', maxWidth: 420, backgroundColor: colores.blanco, borderRadius: 16, padding: espacio.l, gap: espacio.m },
  titulo: { fontSize: 18, fontWeight: '700', color: colores.texto },
  mensaje: { fontSize: 15, color: colores.textoSecundario },
  acciones: { flexDirection: 'row', gap: espacio.m, marginTop: 4 },
});
