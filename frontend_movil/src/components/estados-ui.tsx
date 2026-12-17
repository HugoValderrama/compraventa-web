import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { colores } from '@/constants/tema';
import type { EstadoPedido } from '@/types';

const COLOR_ESTADO: Record<EstadoPedido, string> = {
  Recibido: '#B26A00',
  'En preparación': '#B26A00',
  Enviado: '#0070D6',
  Entregado: '#1E8E3E',
  Cancelado: '#C62828',
};

// Estado del pedido como en el Figma: punto de color + texto.
export function EstadoPedidoChip({ estado }: { estado: EstadoPedido }) {
  const color = COLOR_ESTADO[estado];
  return (
    <View style={e.chip} accessible accessibilityLabel={`Estado: ${estado}`}>
      <View style={[e.punto, { backgroundColor: color }]} />
      <Text style={[e.chipTexto, { color }]}>{estado}</Text>
    </View>
  );
}

export function Esqueleto({ ancho = '100%', alto = 16, redondeo = 6 }: { ancho?: DimensionValue; alto?: number; redondeo?: number }) {
  const opacidad = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(opacidad, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacidad, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    animacion.start();
    return () => animacion.stop();
  }, [opacidad]);
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      style={{ width: ancho, height: alto, borderRadius: redondeo, backgroundColor: '#E3E6EA', opacity: opacidad }}
    />
  );
}

export function EstadoVacio({ titulo, descripcion, textoBoton, onPress }: { titulo: string; descripcion?: string; textoBoton?: string; onPress?: () => void }) {
  return (
    <Tarjeta>
      <Text accessibilityRole="header" style={e.vacioTitulo}>{titulo}</Text>
      {descripcion ? <Text style={e.vacioTexto}>{descripcion}</Text> : null}
      {textoBoton && onPress ? <Boton texto={textoBoton} onPress={onPress} /> : null}
    </Tarjeta>
  );
}

const e = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  punto: { width: 10, height: 10, borderRadius: 5 },
  chipTexto: { fontSize: 13, fontWeight: '700' },
  vacioTitulo: { fontSize: 18, fontWeight: '700', color: colores.texto },
  vacioTexto: { color: colores.textoSecundario },
});
