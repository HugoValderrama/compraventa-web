import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Boton, Campo, Tarjeta } from '@/components/base';
import { estilos as e } from '@/components/publicaciones-ui';
import { colores } from '@/constants/tema';
import { usarDatos } from '@/hooks/usar-datos';
import { api } from '@/services/api';

const VACIO = {
  nombre: '', categoria: '', descripcion: '', modalidad: 'Presencial', ubicacion: '', duracion: '', cupos: '1', precio: '',
  unidadCobro: 'persona', restriccionEdad: 'Ninguna', diasHorario: '', proximaFecha: '', permiteCotizacion: false,
  foto: '', condiciones: '', incluye: '',
};
type Valores = typeof VACIO;

const caja = { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colores.borde } as const;

export function ServicioFormulario({ id, inicial }: { id?: string; inicial?: any }) {
  const [v, setV] = useState<Valores>(() => inicial
    ? { ...VACIO, ...inicial, precio: String(inicial.precio), cupos: String(inicial.cupos) }
    : VACIO);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const categorias = usarDatos<{ categoriasDisponibles: { id: number; nombre: string }[] }>('/api/servicios?tamanoPagina=1');
  const poner = (k: keyof Valores, valor: string | boolean) => setV((a) => ({ ...a, [k]: valor }));
  const [abierta, setAbierta] = useState('');

  const campo = (etiqueta: string, k: keyof Valores, max: number) => (
    <Campo etiqueta={etiqueta} maxLength={max} value={String(v[k])} onChangeText={(t) => poner(k, t)}
      multiline={max === 500} keyboardType={k === 'precio' || k === 'cupos' ? 'number-pad' : 'default'} />
  );

  // Lista desplegable: al tocarla muestra las opciones debajo.
  const lista = (etiqueta: string, k: keyof Valores, opciones: string[]) => (
    <View style={{ gap: 4 }}>
      <Text>{etiqueta}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${v[k] || 'sin elegir'}`}
        onPress={() => setAbierta(abierta === k ? '' : k)} style={caja}>
        <Text>{String(v[k]) || 'Elegir'} ▾</Text>
      </Pressable>
      {abierta === k && opciones.map((o) => (
        <Pressable key={o} accessibilityRole="button" onPress={() => { poner(k, o); setAbierta(''); }} style={caja}>
          <Text style={v[k] === o ? { color: colores.primario, fontWeight: '700' } : undefined}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );

  const elegirFoto = async () => {
    setError('');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.3, base64: true });
    const foto = r.canceled ? undefined : r.assets[0];
    if (!foto?.base64) return;
    const datos = `data:${foto.mimeType ?? 'image/jpeg'};base64,${foto.base64}`;
    if (datos.length > 1_500_000) setError('La foto es demasiado grande. Elige una más liviana.');
    else poner('foto', datos);
  };

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      await api(id ? `/api/servicios/${id}` : '/api/servicios', {
        metodo: id ? 'PUT' : 'POST', cuerpo: { ...v, precio: Number(v.precio), cupos: Number(v.cupos) },
      });
      router.navigate('/servicios');
    } catch (err: any) { setError(err.message); }
    finally { setGuardando(false); }
  };

  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.lista} keyboardShouldPersistTaps="handled">
      <Tarjeta>
        {campo('Nombre del servicio *', 'nombre', 50)}
        {lista('Categoría *', 'categoria', categorias.datos?.categoriasDisponibles.map((c) => c.nombre) ?? [])}
        {!!categorias.error && <Text>{categorias.error}</Text>}
        {lista('Modalidad *', 'modalidad', ['Presencial', 'Online', 'Mixto'])}
        {campo('Descripción y alcance *', 'descripcion', 500)}
        {campo('Precio (CLP) *', 'precio', 9)}
        {lista('Unidad de cobro *', 'unidadCobro', ['persona', 'hora', 'servicio'])}
        {campo('Condiciones y cancelación *', 'condiciones', 500)}
        {campo('Lugar de atención *', 'ubicacion', 100)}
        {campo('Duración *', 'duracion', 100)}
        {campo('Cupos *', 'cupos', 4)}
        {campo('Días y horario *', 'diasHorario', 100)}
        {campo('Próxima fecha disponible (aaaa-mm-dd)', 'proximaFecha', 10)}
        {campo('Incluye', 'incluye', 500)}
        {lista('Restricción de edad', 'restriccionEdad', ['Ninguna', 'Solo mayores de 18 años'])}
        <Text>Permitir solicitudes de cotización</Text>
        <Switch value={v.permiteCotizacion} onValueChange={(x) => poner('permiteCotizacion', x)} />
        {!!v.foto && <Image source={{ uri: v.foto }} style={{ height: 160, borderRadius: 10 }} />}
        <Boton secundario texto={v.foto ? 'Cambiar foto del servicio' : 'Agregar foto del servicio'} onPress={elegirFoto} />
        {!!error && <Text style={{ color: '#C62828' }}>{error}</Text>}
        <Boton texto={guardando ? 'Guardando…' : 'Guardar y publicar'} deshabilitado={guardando} onPress={guardar} />
        <Boton secundario texto="Cancelar" onPress={() => router.navigate('/servicios')} />
      </Tarjeta>
    </ScrollView>
  );
}
