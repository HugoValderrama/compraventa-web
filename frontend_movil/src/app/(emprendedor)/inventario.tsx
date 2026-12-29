import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Btn, C, Campo, Pantalla, Tarj, aviso, s, useDatos } from '@/components/lg';
import { USAR_API, api } from '@/services/api';

type Item = { varianteId: number; productoNombre: string; etiqueta: string; sku: string; stock: number };
const item = (varianteId: number, productoNombre: string, etiqueta: string, sku: string, stock: number): Item => ({ varianteId, productoNombre, etiqueta, sku, stock });
const demo = [item(1, 'Florero Gres', 'S', 'TT-FGS-S', 2), item(2, 'Florero Gres', 'M', 'TT-FGS-M', 12), item(3, 'Florero Gres', 'L', 'TT-FGS-L', 0), item(4, 'Taza de gres natural', '', 'TT-TG-01', 3)];
const cargar = () => api<Item[]>('/api/me/inventory');

export default function Inventario() {
  const { datos, setDatos, recargar } = useDatos(cargar, demo);
  const [busqueda, setBusqueda] = useState('');
  const [cambios, setCambios] = useState<Record<number, number>>({});
  const stock = (i: Item) => cambios[i.varianteId] ?? i.stock;
  const todos = datos ?? [];
  const q = busqueda.trim().toLowerCase();
  const mover = (i: Item, d: number) => setCambios((c) => ({ ...c, [i.varianteId]: Math.min(99999, Math.max(0, stock(i) + d)) }));
  const guardar = async () => {
    try {
      if (USAR_API) for (const [id, n] of Object.entries(cambios)) await api(`/api/variants/${id}/stock`, { metodo: 'PATCH', cuerpo: { stock: n } });
      else setDatos(todos.map((i) => ({ ...i, stock: stock(i) })));
      setCambios({}); recargar(); aviso('Cambios guardados.');
    } catch (e) { aviso(e); }
  };
  return (
    <Pantalla>
      <Tarj>
        <Campo label="Buscar producto o SKU" placeholder="Nombre o código" value={busqueda} onChangeText={setBusqueda} />
        <Text style={{ fontSize: 13, fontWeight: '700', color: C.rojo }}>
          {todos.filter((i) => stock(i) > 0 && stock(i) <= 3).length} con stock bajo · {todos.filter((i) => stock(i) === 0).length} agotado
        </Text>
      </Tarj>
      {todos.filter((i) => `${i.productoNombre} ${i.sku}`.toLowerCase().includes(q)).map((i) => {
        const n = stock(i);
        return (
          <Tarj key={i.varianteId}>
            <Text style={s.nombre}>{[i.productoNombre, i.etiqueta].filter(Boolean).join(' · ')}</Text>
            <Text style={s.detalle}>{i.sku || 'Sin SKU'} · Disponible: {n}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 14, color: C.gris }}>Nuevo stock</Text>
              <Pressable hitSlop={12} accessibilityLabel="Restar" onPress={() => mover(i, -1)}><Text style={{ fontWeight: '700', fontSize: 18, paddingHorizontal: 6 }}>−</Text></Pressable>
              <Text style={{ fontWeight: '700' }}>{n}</Text>
              <Pressable hitSlop={12} accessibilityLabel="Sumar" onPress={() => mover(i, 1)}><Text style={{ fontWeight: '700', fontSize: 18, paddingHorizontal: 6 }}>+</Text></Pressable>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: n <= 3 ? C.rojo : C.verde }}>● {n === 0 ? 'Agotado' : n <= 3 ? 'Stock bajo' : 'Disponible'}</Text>
          </Tarj>
        );
      })}
      <Btn t="Guardar cambios" on={guardar} />
      <Text style={{ fontSize: 12, color: '#fff' }}>Alerta automática: 3 unidades o menos. El stock reservado no está disponible para venta.</Text>
    </Pantalla>
  );
}
