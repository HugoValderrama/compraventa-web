import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

// Toast que se cierra solo a los 2 s. Renderiza `nodo` dentro de un View que ocupe la pantalla.
// `abajo`: separación del borde inferior (súbela si hay una barra fija abajo).
export function useAvisoLocal(abajo = 24) {
  const [aviso, setAviso] = useState<{ texto: string; k: number } | null>(null);

  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), 2000);
    return () => clearTimeout(t);
  }, [aviso]);

  const nodo = aviso ? (
    <View pointerEvents="none" style={[e.contenedor, { bottom: abajo }]}>
      <View accessibilityLiveRegion="polite" style={e.aviso}>
        <Text style={e.texto}>{aviso.texto}</Text>
      </View>
    </View>
  ) : null;

  return { avisar: (texto: string) => setAviso({ texto, k: Date.now() }), nodo };
}

const e = StyleSheet.create({
  contenedor: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  aviso: { backgroundColor: '#1E1E1E', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16 },
  texto: { color: '#FFFFFF', fontWeight: '600' },
});
