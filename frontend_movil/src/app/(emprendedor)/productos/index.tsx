import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Btn, C, Fila, Pantalla, Tarj, aviso, useDatos } from '@/components/lg';
import { USAR_API } from '@/services/api';
import { guardarProducto, misProductos, pesos, productosDemo, type Producto } from '@/services/vendedor';

export default function MisProductos() {
  const { datos, setDatos, recargar } = useDatos(misProductos, productosDemo);
  const [filtro, setFiltro] = useState(0);
  const todos = datos ?? [];
  const grupos = [todos, todos.filter((p) => p.activo), todos.filter((p) => !p.activo)];
  const alternar = async (p: Producto) => {
    const nuevo = { ...p, activo: !p.activo };
    if (!USAR_API) return setDatos(todos.map((x) => (x.id === p.id ? nuevo : x)));
    const { id, oferta, ...resto } = nuevo;
    try { await guardarProducto(resto, id); recargar(); } catch (e) { aviso(e); }
  };
  const detalle = (p: Producto) => {
    const stock = p.variantes.reduce((n, v) => n + v.stock, 0);
    const tallas = p.variantes.map((v) => v.etiqueta).filter(Boolean).join(', ');
    return p.activo ? ['Activo', tallas && `${p.tipoVariante === 'Talla' ? 'Tallas' : p.tipoVariante} ${tallas}`, `Stock: ${stock}`].filter(Boolean).join(' · ') : 'Pausado · Sin disponibilidad';
  };
  return (
    <Pantalla>
      <Btn t="+  Agregar producto" on={() => router.push('/productos/nuevo')} />
      <View style={{ flexDirection: 'row', backgroundColor: C.suave, borderRadius: 10, padding: 4 }}>
        {['Todos', 'Activos', 'Pausados'].map((n, i) => (
          <Pressable key={n} onPress={() => setFiltro(i)} style={{ flex: 1, height: 37, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: filtro === i ? C.azul : 'transparent' }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: filtro === i ? '#fff' : C.azul }}>{n} ({grupos[i].length})</Text>
          </Pressable>
        ))}
      </View>
      {grupos[filtro].map((p) => (
        <Tarj key={p.id}>
          <Fila nombre={p.nombre} detalle={detalle(p)} precio={pesos(p.precio)} foto={p.fotos[0] ? { uri: p.fotos[0] } : undefined} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn flex tipo="borde" t="Editar" on={() => router.push({ pathname: '/productos/[id]/editar', params: { id: p.id } })} />
            <Btn flex tipo="borde" t={p.activo ? 'Pausar' : 'Activar'} on={() => alternar(p)} />
          </View>
        </Tarj>
      ))}
    </Pantalla>
  );
}
