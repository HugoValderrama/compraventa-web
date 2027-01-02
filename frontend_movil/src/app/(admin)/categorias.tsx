import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TextInput } from 'react-native';
import { HojaInferior } from '@/components/base';
import { aviso, Btn, C, s, Selector, Tarj } from '@/components/lg';
import { colores } from '@/constants/tema';
import { api, USAR_API } from '@/services/api';

type Nodo = { id: number; nombre: string; categoriaPadreId: number | null; subcategorias?: Nodo[] };
type Fila = Nodo & { ruta: string; ancestros: number[] };

const RAIZ = 'Ninguna (principal)';

const aplanar = (nodos: Nodo[], prefijo = '', ancestros: number[] = []): Fila[] =>
  nodos.flatMap((n) => {
    const ruta = prefijo ? `${prefijo} > ${n.nombre}` : n.nombre;
    return [{ ...n, ruta, ancestros }, ...aplanar(n.subcategorias ?? [], ruta, [...ancestros, n.id])];
  });

export default function Categorias() {
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [padre, setPadre] = useState(RAIZ);
  const [borrar, setBorrar] = useState<Fila | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => {
    if (!USAR_API) return;
    setError('');
    api<any>('/api/categorias')
      .then((r) => setFilas(aplanar(Array.isArray(r) ? r : r.data)))
      .catch((e) => setError(e.message));
  }, []);
  useFocusEffect(cargar);

  const limpiar = () => { setEditando(null); setNombre(''); setPadre(RAIZ); };

  const enviar = async (ruta: string, metodo: 'POST' | 'PUT' | 'DELETE', cuerpo?: object) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await api(ruta, { metodo, cuerpo });
      limpiar();
      cargar();
    } catch (e) {
      aviso(e);
    } finally {
      setBorrar(null);
      setOcupado(false);
    }
  };

  const guardar = () => {
    const cuerpo = { nombre: nombre.trim(), categoriaPadreId: filas?.find((f) => f.ruta === padre)?.id ?? null };
    if (!cuerpo.nombre) return;
    if (editando === null) enviar('/api/admin/categorias', 'POST', cuerpo);
    else enviar(`/api/admin/categorias/${editando}`, 'PUT', cuerpo);
  };

  const editar = (f: Fila) => {
    setEditando(f.id);
    setNombre(f.nombre);
    setPadre(filas?.find((p) => p.id === f.categoriaPadreId)?.ruta ?? RAIZ);
  };

  // No puede ser hija de sí misma ni de una descendiente
  const padres = (filas ?? []).filter((f) => editando === null || (f.id !== editando && !f.ancestros.includes(editando)));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      {!USAR_API ? (
        <Tarj><Text style={s.detalle}>Activa la API para administrar categorías.</Text></Tarj>
      ) : error ? (
        <Tarj>
          <Text style={{ color: C.rojo }}>{error}</Text>
          <Btn t="Reintentar" tipo="borde" on={cargar} />
        </Tarj>
      ) : filas === null ? <ActivityIndicator color="#fff" /> : (
        <>
          <Tarj>
            <Text style={s.nombre}>{editando === null ? 'Nueva categoría' : 'Editar categoría'}</Text>
            <TextInput value={nombre} onChangeText={setNombre} maxLength={60} placeholder="Nombre"
              placeholderTextColor="#888" style={[s.nombre, { borderWidth: 1, borderColor: '#888', borderRadius: 8, padding: 10 }]} />
            <Selector label="Categoría padre" valor={padre} opciones={[RAIZ, ...padres.map((f) => f.ruta)]} on={setPadre} />
            <Btn t={ocupado ? 'Guardando...' : 'Guardar'} on={guardar} />
            {editando !== null && <Btn t="Cancelar edición" tipo="borde" on={limpiar} />}
          </Tarj>
          {filas.map((f) => (
            <Tarj key={f.id}>
              <Text style={s.nombre}>{f.ruta}</Text>
              <Btn t="Editar" tipo="borde" on={() => editar(f)} />
              <Btn t="Eliminar" tipo="borde" on={() => setBorrar(f)} />
            </Tarj>
          ))}
        </>
      )}

      <HojaInferior visible={borrar !== null} onCerrar={() => setBorrar(null)}>
        <Text style={s.nombre}>¿Eliminar "{borrar?.nombre}"?</Text>
        <Btn t="Eliminar" on={() => { if (borrar) enviar(`/api/admin/categorias/${borrar.id}`, 'DELETE'); }} />
        <Btn t="Cancelar" tipo="borde" on={() => setBorrar(null)} />
      </HojaInferior>
    </ScrollView>
  );
}
