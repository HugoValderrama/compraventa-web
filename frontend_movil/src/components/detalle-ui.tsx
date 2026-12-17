import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Esqueleto, EstadoVacio } from '@/components/estados-ui';
import { colores, espacio } from '@/constants/tema';
import type { EstadoPedido } from '@/types';
import { estados } from '@/utils/pedidos';

export function PantallaCompra({ children, aviso }: { children: ReactNode; aviso?: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <ScrollView contentContainerStyle={{ padding: espacio.l, gap: espacio.m }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {aviso}
    </View>
  );
}

// Carga, error o compra inexistente.
export function SinCompra({ cargando, error, onReintentar, onVolver }: { cargando: boolean; error: boolean; onReintentar: () => void; onVolver: () => void }) {
  if (cargando) {
    return (
      <View style={e.tarjetaCarga} accessible accessibilityLabel="Cargando compra">
        <Esqueleto ancho="50%" alto={22} />
        <Esqueleto ancho="70%" alto={14} />
        <Esqueleto alto={48} redondeo={10} />
      </View>
    );
  }
  if (error) return <EstadoVacio titulo="No se pudo cargar la compra" textoBoton="Reintentar" onPress={onReintentar} />;
  return <EstadoVacio titulo="Compra no encontrada" textoBoton="Volver a mis compras" onPress={onVolver} />;
}

export function FilaDato({ etiqueta, valor, destacado }: { etiqueta: string; valor: ReactNode; destacado?: boolean }) {
  return (
    <View style={e.fila}>
      <Text style={[e.etiqueta, destacado && { fontWeight: '700', color: colores.texto }]}>{etiqueta}</Text>
      <View style={e.valorCaja}>
        {typeof valor === 'string' ? <Text style={[e.valor, destacado && e.valorDestacado]}>{valor}</Text> : valor}
      </View>
    </View>
  );
}

// Número de seguimiento que se copia al tocarlo.
export function NumeroSeguimiento({ numero, onCopiar }: { numero: string; onCopiar: (n: string) => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Copiar número de seguimiento ${numero}`} onPress={() => onCopiar(numero)}
      style={e.copiar}>
      <Text style={e.copiarTexto}>{numero}</Text>
      <Ionicons name="copy-outline" size={16} color={colores.primario} />
    </Pressable>
  );
}

// Línea compacta de 4 estados (no se corta en pantallas angostas: cada paso mide 1/4 del ancho).
export function LineaEstadoPedido({ estado }: { estado: EstadoPedido }) {
  const actual = estados.indexOf(estado);
  if (actual < 0) return null; // Cancelado: solo se muestra la etiqueta de estado
  return (
    <View accessible accessibilityLabel={`Paso ${actual + 1} de ${estados.length}: ${estado}`} style={e.linea}>
      {estados.map((nombre, i) => (
        <View key={nombre} style={e.paso}>
          <View style={e.filaPunto}>
            <View style={[e.tramo, i > 0 && i <= actual && e.tramoHecho, i === 0 && { opacity: 0 }]} />
            <View style={[e.punto, i <= actual && e.puntoHecho]} />
            <View style={[e.tramo, i < actual && e.tramoHecho, i === estados.length - 1 && { opacity: 0 }]} />
          </View>
          <Text style={[e.nombrePaso, i <= actual && { color: colores.texto, fontWeight: '700' }]}>{nombre}</Text>
        </View>
      ))}
    </View>
  );
}

// Lista vertical de estados, como en el frame de Seguimiento.
export function PasosEnvio({ estado }: { estado: EstadoPedido }) {
  const actual = estados.indexOf(estado);
  return (
    <View style={{ gap: 12 }}>
      {estados.map((nombre, i) => {
        const hecho = i <= actual;
        return (
          <View key={nombre} style={e.pasoVertical} accessible accessibilityLabel={`${nombre}${hecho ? ', completado' : ', pendiente'}`}>
            <View style={[e.puntoV, hecho && e.puntoHecho]} />
            <Text style={[e.textoV, hecho && { color: colores.primario, fontWeight: '700' }]}>{nombre}</Text>
          </View>
        );
      })}
    </View>
  );
}

const e = StyleSheet.create({
  tarjetaCarga: { backgroundColor: colores.blanco, borderRadius: 16, padding: espacio.l, gap: 10 },
  fila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: espacio.m },
  etiqueta: { color: colores.textoSecundario, fontSize: 14 },
  valorCaja: { flex: 1, alignItems: 'flex-end' },
  valor: { color: colores.texto, fontSize: 14, fontWeight: '500', textAlign: 'right' },
  valorDestacado: { color: colores.primario, fontSize: 20, fontWeight: '700' },
  copiar: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  copiarTexto: { color: colores.primario, fontSize: 14, fontWeight: '700' },
  linea: { flexDirection: 'row' },
  paso: { flex: 1, alignItems: 'center', gap: 6 },
  filaPunto: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  tramo: { flex: 1, height: 2, backgroundColor: colores.borde },
  tramoHecho: { backgroundColor: colores.primario },
  punto: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colores.borde, backgroundColor: colores.blanco },
  puntoHecho: { borderColor: colores.primario, backgroundColor: colores.primario },
  nombrePaso: { fontSize: 11, color: colores.textoSecundario, textAlign: 'center' },
  pasoVertical: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  puntoV: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colores.borde, backgroundColor: colores.blanco },
  textoV: { fontSize: 16, color: colores.textoSecundario },
});
