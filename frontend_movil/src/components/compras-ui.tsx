import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Esqueleto, EstadoPedidoChip } from '@/components/estados-ui';
import { colores, espacio, radio } from '@/constants/tema';
import type { Pedido } from '@/types';
import { fechaCorta } from '@/utils/fecha-corta';
import { pesos } from '@/utils/formato';
import { totalPedido } from '@/utils/pedidos';

const AZUL_CLARO = '#E8F4FD';

// Control segmentado de ancho fijo, como en el Figma.
export function PestanasEstado({ opciones, activa, onCambiar }: { opciones: { clave: string; etiqueta: string }[]; activa: string; onCambiar: (clave: string) => void }) {
  return (
    <View accessibilityRole="tablist" style={e.pestanas}>
      {opciones.map((o) => {
        const activo = o.clave === activa;
        return (
          <Pressable key={o.clave} accessibilityRole="tab" accessibilityState={{ selected: activo }}
            onPress={() => onCambiar(o.clave)} style={[e.pestana, activo && e.pestanaActiva]}>
            <Text style={[e.pestanaTexto, activo && { color: colores.blanco }]}>{o.etiqueta}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Toda la tarjeta es tocable; "Ver detalle" es solo la indicación visual.
export function TarjetaCompra({ pedido, onPress }: { pedido: Pedido; onPress: () => void }) {
  const primero = pedido.items[0];
  const otros = pedido.items.length - 1;
  const total = pesos(totalPedido(pedido));
  const nombre = primero?.nombre ?? 'Sin productos';
  return (
    <Pressable accessibilityRole="button"
      accessibilityLabel={`Compra ${pedido.id}, ${pedido.estado}, ${nombre}${otros > 0 ? ` y ${otros} más` : ''}, total ${total}. Ver detalle`}
      onPress={onPress} style={({ pressed }) => [e.tarjeta, pressed && { opacity: 0.85 }]}>
      <View style={e.cabecera}>
        <EstadoPedidoChip estado={pedido.estado} />
        <Text style={e.numero}>#{pedido.id}</Text>
      </View>
      <View style={e.fila}>
        <View style={e.miniatura}>
          <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
        </View>
        <View style={e.datos}>
          <Text style={e.nombre} numberOfLines={2}>
            {nombre}
            {otros > 0 ? <Text style={e.mas}>{` y ${otros} más`}</Text> : null}
          </Text>
          <Text style={e.sub} numberOfLines={1}>{`${pedido.tienda} · ${fechaCorta(pedido.fecha)}`}</Text>
          <Text style={e.totalEtiqueta}>
            {'Total  '}
            <Text style={e.precio}>{total}</Text>
          </Text>
        </View>
      </View>
      <View style={e.verDetalle}>
        <Text style={e.verDetalleTexto}>Ver detalle</Text>
      </View>
    </Pressable>
  );
}

export function TarjetaEsqueleto() {
  return (
    <View style={e.tarjeta} accessible accessibilityLabel="Cargando compra">
      <Esqueleto ancho={90} alto={14} />
      <View style={e.fila}>
        <Esqueleto ancho={68} alto={68} redondeo={8} />
        <View style={[e.datos, { gap: 8 }]}>
          <Esqueleto ancho="80%" />
          <Esqueleto ancho="60%" alto={12} />
          <Esqueleto ancho={70} />
        </View>
      </View>
      <Esqueleto alto={44} redondeo={radio} />
    </View>
  );
}

const e = StyleSheet.create({
  pestanas: { flexDirection: 'row', backgroundColor: AZUL_CLARO, borderRadius: 12, padding: 4 },
  pestana: { flex: 1, minHeight: 44, borderRadius: radio, alignItems: 'center', justifyContent: 'center' },
  pestanaActiva: { backgroundColor: colores.primario },
  pestanaTexto: { color: colores.primario, fontWeight: '700', fontSize: 14 },
  tarjeta: { backgroundColor: colores.blanco, borderRadius: 16, padding: 14, gap: 10 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  numero: { color: colores.textoSecundario, fontSize: 13, fontWeight: '600' },
  fila: { flexDirection: 'row', gap: espacio.m },
  miniatura: { width: 68, height: 68, borderRadius: 8, backgroundColor: '#E3E6EA', alignItems: 'center', justifyContent: 'center' },
  datos: { flex: 1, gap: 2 },
  nombre: { color: colores.texto, fontSize: 16, fontWeight: '700' },
  mas: { color: colores.textoSecundario, fontSize: 14, fontWeight: '400' },
  sub: { color: colores.textoSecundario, fontSize: 13 },
  totalEtiqueta: { color: colores.textoSecundario, fontSize: 13, marginTop: 2 },
  precio: { color: colores.primario, fontSize: 16, fontWeight: '700' },
  verDetalle: { minHeight: 44, borderRadius: radio, borderWidth: 1, borderColor: colores.primario, alignItems: 'center', justifyContent: 'center' },
  verDetalleTexto: { color: colores.primario, fontWeight: '700', fontSize: 16 },
});
