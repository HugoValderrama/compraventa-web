import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, s } from '@/components/lg';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const aIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoyIso = () => aIso(new Date());

/** Campo de fecha con calendario desplegable. Las fechas van como aaaa-mm-dd. */
export function CampoFecha({ label, valor, minimo, error, hora, on }: { label: string; valor: string; minimo: string; error: string; hora: string; on: (v: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState(new Date());
  const [aviso, setAviso] = useState('');
  const abrir = () => {
    const [a, m] = (valor || minimo).split('-').map(Number);
    setMes(new Date(a, m - 1, 1)); setAviso(''); setAbierto(!abierto);
  };
  const mover = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const elegir = (iso: string) => {
    if (iso < minimo) return setAviso(error);
    on(iso); setAbierto(false);
  };
  const desfase = (new Date(mes.getFullYear(), mes.getMonth(), 1).getDay() + 6) % 7; // semana desde lunes
  const dias = Array.from({ length: 42 }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1 - desfase));
  const enlace = { color: C.azul, fontWeight: '700' as const, padding: 6 };
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={abrir} style={[s.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <Text style={{ fontSize: 15, color: valor ? C.texto : C.gris }}>{valor ? `${valor.split('-').reverse().join('/')} · ${hora}` : 'dd/mm/aaaa'}</Text>
        <Text>📅</Text>
      </Pressable>
      {abierto && (
        <View style={{ borderWidth: 1, borderColor: C.borde, borderRadius: 8, padding: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 6 }}>
            <Text style={{ flex: 1, fontWeight: '700' }}>{MESES[mes.getMonth()]} de {mes.getFullYear()}</Text>
            <Pressable hitSlop={8} accessibilityLabel="Mes anterior" onPress={() => mover(-1)}><Text style={{ fontSize: 22 }}>↑</Text></Pressable>
            <Pressable hitSlop={8} accessibilityLabel="Mes siguiente" onPress={() => mover(1)}><Text style={{ fontSize: 22 }}>↓</Text></Pressable>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'].map((d) => <Text key={d} style={{ width: '14.28%', textAlign: 'center', paddingVertical: 6 }}>{d}</Text>)}
            {dias.map((d) => {
              const iso = aIso(d);
              const elegido = iso === valor;
              const tenue = iso < minimo || d.getMonth() !== mes.getMonth();
              return (
                <Pressable key={iso} onPress={() => elegir(iso)} style={{ width: '14.28%', height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 4, backgroundColor: elegido ? C.azul : 'transparent' }}>
                  <Text style={{ color: elegido ? '#fff' : tenue ? '#B0B0B0' : C.texto }}>{d.getDate()}</Text>
                </Pressable>
              );
            })}
          </View>
          {aviso !== '' && <Text style={{ color: C.rojo, fontSize: 12 }}>{aviso}</Text>}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Pressable onPress={() => { on(''); setAbierto(false); }}><Text style={enlace}>Borrar</Text></Pressable>
            <Pressable onPress={() => elegir(hoyIso())}><Text style={enlace}>Hoy</Text></Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
