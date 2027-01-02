import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Platform, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType, type TextInputProps } from 'react-native';
import { HojaInferior } from '@/components/base';
import { USAR_API } from '@/services/api';

export const C = { azul: '#0088FF', texto: '#1E1E1E', gris: '#707070', borde: '#DDE1E6', suave: '#E8F4FD', verde: '#21864B', rojo: '#C62828' };
export const aviso = (e: unknown) => {
  const texto = e instanceof Error ? e.message : String(e);
  if (Platform.OS === 'web') window.alert(texto);
  else Alert.alert('Laguito Libre', texto);
};

export function Pantalla({ children }: { children: ReactNode }) {
  const nav = useNavigation();
  useEffect(() => { nav.setOptions({ headerTitle: 'LAGUITO LIBRE', headerTitleStyle: { fontSize: 18, fontWeight: '700' } }); }, [nav]);
  return <ScrollView style={{ flex: 1, backgroundColor: '#3026A6' }} contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
export const Tarj = ({ children, gap = 8 }: { children: ReactNode; gap?: number }) => <View style={[s.tarj, { gap }]}>{children}</View>;

export function Btn({ t, on, tipo = 'primario', flex }: { t: string; on: () => void; tipo?: 'primario' | 'borde' | 'texto'; flex?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={on} style={[s.btn, tipo === 'primario' && { backgroundColor: C.azul }, tipo === 'borde' && s.contorno, flex && { flex: 1 }]}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: tipo === 'primario' ? '#fff' : C.azul }}>{t}</Text>
    </Pressable>
  );
}
export function Campo({ label, style, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={C.gris} style={[s.input, style]} {...p} />
    </View>
  );
}
export function Selector({ label, valor, opciones, on }: { label: string; valor: string; opciones: string[]; on: (v: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable accessibilityRole="button" style={[s.input, { justifyContent: 'center' }]} onPress={() => setAbierto(true)}>
        <Text style={{ fontSize: 15, color: C.gris }}>{valor || 'Seleccionar'} ▾</Text>
      </Pressable>
      <HojaInferior visible={abierto} onCerrar={() => setAbierto(false)}>
        <ScrollView style={{ maxHeight: 360 }}>
          {opciones.map((o) => <Pressable key={o} style={{ paddingVertical: 14 }} onPress={() => { on(o); setAbierto(false); }}><Text style={{ fontSize: 16 }}>{o}</Text></Pressable>)}
        </ScrollView>
      </HojaInferior>
    </View>
  );
}
export function Fila({ nombre, detalle, precio, foto }: { nombre: string; detalle: string; precio: string; foto?: ImageSourcePropType }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {foto ? <Image source={foto} style={s.foto} /> : <View style={s.foto} />}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.nombre}>{nombre}</Text>
        <Text style={s.detalle}>{detalle}</Text>
        <Text style={{ fontSize: 15, fontWeight: '700', color: C.azul }}>{precio}</Text>
      </View>
    </View>
  );
}
/** Carga al entrar a la pantalla. Sin EXPO_PUBLIC_USAR_API=1 usa los datos del Figma. */
export function useDatos<T>(cargar: () => Promise<T>, demo: T) {
  const [datos, setDatos] = useState<T | null>(USAR_API ? null : demo);
  const recargar = useCallback(() => { if (USAR_API) cargar().then(setDatos).catch(aviso); }, [cargar]);
  useFocusEffect(recargar);
  return { datos, setDatos, recargar };
}
export const s = StyleSheet.create({
  tarj: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  btn: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  contorno: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.azul },
  label: { fontSize: 13, fontWeight: '700', color: C.gris },
  input: { minHeight: 48, borderWidth: 1, borderColor: C.borde, borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: C.texto },
  foto: { width: 72, height: 72, borderRadius: 10, backgroundColor: C.suave },
  nombre: { fontSize: 15, fontWeight: '700', color: C.texto },
  detalle: { fontSize: 12, color: C.gris },
});
