import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { EstadoVacio, Esqueleto, EstadoPedidoChip } from '@/components/estados-ui';
import { colores, espacio, radio } from '@/constants/tema';
import type { Pedido } from '@/types';
import { fechaHoraCorta } from '@/utils/fecha-corta';
import { pesos } from '@/utils/formato';
import { siguienteEstado, totalPedido } from '@/utils/pedidos';
import { entregaCorta, estaPagado, resumenItems, textoAccion } from '@/utils/pedidos-recibidos';

const AZUL_CLARO = '#E8F4FD';

// Control segmentado con contador, como en el Figma (Todos / Preparar / Enviados / Entregados).
export function PestanasContador({ opciones, activa, onCambiar }: { opciones: { clave: string; etiqueta: string; contador: number }[]; activa: string; onCambiar: (clave: string) => void }) {
  return (
    <View accessibilityRole="tablist" style={e.pestanas}>
      {opciones.map((o) => {
        const activo = o.clave === activa;
        return (
          <Pressable key={o.clave} accessibilityRole="tab" accessibilityLabel={`${o.etiqueta}, ${o.contador}`} accessibilityState={{ selected: activo }}
            onPress={() => onCambiar(o.clave)} style={[e.pestana, activo && { backgroundColor: colores.primario }]}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[e.pestanaTexto, activo && { color: colores.blanco }]}>{`${o.etiqueta} (${o.contador})`}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function BarraBusqueda({ valor, onCambiar }: { valor: string; onCambiar: (t: string) => void }) {
  return (
    <View style={e.busqueda}>
      <Ionicons name="search-outline" size={20} color={colores.textoSecundario} />
      <TextInput accessibilityLabel="Buscar pedido o cliente" placeholder="Buscar pedido o cliente" placeholderTextColor={colores.textoSecundario}
        value={valor} onChangeText={onCambiar} returnKeyType="search" autoCorrect={false} style={e.busquedaTexto} />
      {valor ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => onCambiar('')} style={e.borrar}>
          <Ionicons name="close-circle" size={20} color={colores.textoSecundario} />
        </Pressable>
      ) : null}
    </View>
  );
}

// El área de información y los botones son tocables por separado (así los botones se leen bien con lector de pantalla).
export function TarjetaPedido({ pedido, onVer, onAvanzar, ocupado }: { pedido: Pedido; onVer: () => void; onAvanzar: () => void; ocupado?: boolean }) {
  const siguiente = siguienteEstado(pedido.estado);
  const total = pesos(totalPedido(pedido));
  const resumen = resumenItems(pedido);
  return (
    <View style={e.tarjeta}>
      <Pressable accessibilityRole="button" onPress={onVer} style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.85 }]}
        accessibilityLabel={`Pedido ${pedido.id} de ${pedido.cliente}, ${estaPagado(pedido) ? 'pagado, ' : ''}${pedido.estado}, ${resumen}, total ${total}. Ver detalle`}>
        <View style={e.cabecera}>
          <Text style={[e.pagado, !estaPagado(pedido) && { color: '#B26A00' }]}>{estaPagado(pedido) ? 'Pagado' : 'Pago pendiente'}</Text>
          <Text style={e.separador}>·</Text>
          <EstadoPedidoChip estado={pedido.estado} />
        </View>
        <View style={e.fila}>
          <View style={e.miniatura}>
            <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
          </View>
          <View style={e.datos}>
            <Text style={e.nombre} numberOfLines={1}>{`#${pedido.id} · ${pedido.cliente}`}</Text>
            <Text style={e.sub} numberOfLines={2}>{`${resumen} · ${entregaCorta(pedido)}`}</Text>
            <Text style={e.sub}>{fechaHoraCorta(pedido.fecha)}</Text>
            <Text style={e.precio}>{total}</Text>
          </View>
        </View>
      </Pressable>
      <View style={e.acciones}>
        <Pressable accessibilityRole="button" onPress={onVer} style={[e.boton, e.botonSecundario, { flex: 1 }]}>
          <Text style={[e.botonTexto, { color: colores.primario }]}>Ver detalle</Text>
        </Pressable>
        {siguiente ? (
          <Pressable accessibilityRole="button" disabled={ocupado} onPress={onAvanzar} style={[e.boton, { flex: 1.4 }, ocupado && { opacity: 0.5 }]}>
            <Text style={[e.botonTexto, { color: colores.blanco }]}>{textoAccion(siguiente)}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function TarjetaPedidoEsqueleto() {
  return (
    <View style={e.tarjeta} accessible accessibilityLabel="Cargando pedido">
      <Esqueleto ancho={140} alto={14} />
      <View style={e.fila}>
        <Esqueleto ancho={68} alto={68} redondeo={8} />
        <View style={[e.datos, { gap: 8 }]}>
          <Esqueleto ancho="70%" />
          <Esqueleto ancho="90%" alto={12} />
          <Esqueleto ancho={80} />
        </View>
      </View>
      <Esqueleto alto={44} redondeo={radio} />
    </View>
  );
}

// Carga, error o pedido inexistente.
export function SinPedido({ cargando, error, onReintentar, onVolver }: { cargando: boolean; error: boolean; onReintentar: () => void; onVolver: () => void }) {
  if (cargando) {
    return (
      <View style={e.tarjetaCarga} accessible accessibilityLabel="Cargando pedido">
        <Esqueleto ancho="50%" alto={22} />
        <Esqueleto ancho="70%" alto={14} />
        <Esqueleto alto={48} redondeo={radio} />
      </View>
    );
  }
  if (error) return <EstadoVacio titulo="No se pudo cargar el pedido" textoBoton="Reintentar" onPress={onReintentar} />;
  return <EstadoVacio titulo="Pedido no encontrado" textoBoton="Volver a pedidos" onPress={onVolver} />;
}

const e = StyleSheet.create({
  pestanas: { flexDirection: 'row', backgroundColor: AZUL_CLARO, borderRadius: 12, padding: 4 },
  pestana: { flex: 1, minHeight: 44, borderRadius: radio, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  pestanaTexto: { color: colores.primario, fontWeight: '700', fontSize: 13 },
  busqueda: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colores.blanco, borderRadius: radio, paddingLeft: espacio.m, minHeight: 48 },
  busquedaTexto: { flex: 1, minHeight: 48, fontSize: 16, color: colores.texto },
  borrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tarjeta: { backgroundColor: colores.blanco, borderRadius: 16, padding: 14, gap: 12 },
  tarjetaCarga: { backgroundColor: colores.blanco, borderRadius: 16, padding: espacio.l, gap: 10 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pagado: { color: '#1E8E3E', fontSize: 13, fontWeight: '700' },
  separador: { color: colores.textoSecundario },
  fila: { flexDirection: 'row', gap: espacio.m },
  miniatura: { width: 68, height: 68, borderRadius: 8, backgroundColor: '#E3E6EA', alignItems: 'center', justifyContent: 'center' },
  datos: { flex: 1, gap: 2 },
  nombre: { color: colores.texto, fontSize: 16, fontWeight: '700' },
  sub: { color: colores.textoSecundario, fontSize: 13 },
  precio: { color: colores.primario, fontSize: 16, fontWeight: '700', marginTop: 2 },
  acciones: { flexDirection: 'row', gap: espacio.s },
  boton: { minHeight: 44, borderRadius: radio, backgroundColor: colores.primario, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espacio.s },
  botonSecundario: { backgroundColor: colores.blanco, borderWidth: 1, borderColor: colores.primario },
  botonTexto: { fontWeight: '700', fontSize: 14, textAlign: 'center' },
});
