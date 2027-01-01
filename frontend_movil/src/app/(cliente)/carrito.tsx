import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, espacio, radio } from '@/constants/tema';
import { aviso } from '@/components/lg';
import { useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import { cambiarCantidad, quitarDelCarrito } from '@/services/carrito';
import { pesos } from '@/utils/formato';

function Boton({ texto, onPress, secundario }: { texto: string; onPress: () => void; secundario?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[e.boton, secundario && e.botonSecundario]}>
      <Text style={[e.botonTexto, secundario && e.azul]}>{texto}</Text>
    </Pressable>
  );
}

export default function Carrito() {
  const { items, setItems, recargarCarrito } = useApp();
  const [porEliminar, setPorEliminar] = useState<number | null>(null);
  const total = items.reduce((suma, i) => suma + i.precio * i.cantidad, 0);

  const fallo = (e: any) => aviso(e);
  useFocusEffect(useCallback(() => { recargarCarrito().catch(fallo); }, [recargarCarrito]));

  const cambiar = (id: number, paso: number) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    const cantidad = Math.min(item.stock, Math.max(1, item.cantidad + paso));
    if (cantidad === item.cantidad) return;
    if (USAR_API) cambiarCantidad(id, cantidad).then(recargarCarrito).catch(fallo);
    else setItems((actual) => actual.map((i) => (i.id === id ? { ...i, cantidad } : i)));
  };

  const eliminar = () => {
    const id = porEliminar!;
    setPorEliminar(null);
    if (USAR_API) quitarDelCarrito(id).then(recargarCarrito).catch(fallo);
    else setItems((actual) => actual.filter((i) => i.id !== id));
  };

  return (
    <View style={e.fondo}>
      <FlatList
        data={items}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={e.lista}
        renderItem={({ item }) => (
          <View style={e.tarjeta}>
            <View style={e.fila}>
              <View style={e.imagen}>
                <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
              </View>
              <View style={e.datos}>
                <Text style={e.nombre}>{item.nombre}</Text>
                <Text style={e.gris}>{item.tienda}</Text>
                <Text style={[e.nombre, e.azul]}>{pesos(item.precio)}</Text>
              </View>
            </View>
            <View style={e.entre}>
              <View style={e.fila}>
                <Pressable style={e.tactil} accessibilityRole="button" accessibilityLabel="Quitar una unidad" onPress={() => cambiar(item.id, -1)}>
                  <Text style={[e.signo, e.azul]}>−</Text>
                </Pressable>
                <Text style={[e.nombre, e.cantidad]}>{item.cantidad}</Text>
                <Pressable style={e.tactil} accessibilityRole="button" accessibilityLabel="Agregar una unidad" onPress={() => cambiar(item.id, 1)}>
                  <Text style={[e.signo, e.azul]}>+</Text>
                </Pressable>
              </View>
              <Pressable style={e.tactil} accessibilityRole="button" onPress={() => setPorEliminar(item.id)}>
                <Text style={[e.nombre, e.azul]}>Eliminar</Text>
              </Pressable>
            </View>
          </View>
        )}
        ListFooterComponent={
          items.length ? (
            <View style={e.tarjeta}>
              <View style={e.entre}>
                <Text style={e.gris}>Subtotal</Text>
                <Text>{pesos(total)}</Text>
              </View>
              <View style={e.entre}>
                <Text style={e.total}>Total</Text>
                <Text style={[e.total, e.azul]}>{pesos(total)}</Text>
              </View>
                            <Boton texto="Proceder al pago  →" onPress={() => router.navigate('/checkout')} />
            </View>
          ) : undefined
        }
        
        ListEmptyComponent={
          <View style={e.tarjeta}>
            <Text style={e.total}>Tu carrito está vacío</Text>
            <Boton texto="Ir a categorías" onPress={() => router.navigate('/catalogo')} />
          </View>
        }
      />
      <Modal visible={porEliminar !== null} transparent animationType="slide" onRequestClose={() => setPorEliminar(null)}>
        <View style={e.velo}>
          <View style={e.hoja}>
            <Text style={e.total}>¿Eliminar este producto?</Text>
            <Boton texto="Eliminar" onPress={eliminar} />
            <Boton texto="Cancelar" secundario onPress={() => setPorEliminar(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const e = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.fondo },
  lista: { padding: espacio.l, gap: espacio.m },
  tarjeta: { backgroundColor: colores.blanco, borderRadius: 16, padding: espacio.l, gap: espacio.m },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  entre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  imagen: { width: 72, height: 72, borderRadius: radio, backgroundColor: colores.borde, alignItems: 'center', justifyContent: 'center' },
  datos: { flex: 1, gap: 4 },
  nombre: { fontSize: 15, fontWeight: '700', color: colores.texto },
  gris: { color: colores.textoSecundario },
  azul: { color: colores.primario },
  tactil: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  signo: { fontSize: 22, fontWeight: '700' },
  cantidad: { minWidth: 16, textAlign: 'center' },
  total: { fontSize: 18, fontWeight: '700', color: colores.texto },
  boton: { minHeight: 48, borderRadius: radio, backgroundColor: colores.primario, alignItems: 'center', justifyContent: 'center' },
  botonSecundario: { backgroundColor: colores.blanco, borderWidth: 1, borderColor: colores.primario },
  botonTexto: { color: colores.blanco, fontWeight: '700', fontSize: 16 },
  velo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  hoja: { backgroundColor: colores.blanco, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: espacio.l, paddingBottom: 32, gap: espacio.m },
});
