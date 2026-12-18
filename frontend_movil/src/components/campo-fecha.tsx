import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colores, espacio, radio } from '@/constants/tema';
import { fechaCorta } from '@/utils/fecha-corta';

export type PropsCampoFecha = { etiqueta: string; valor: string; onCambiar: (aaaaMmDd: string) => void; error?: string };

const aFecha = (v: string) => {
  const [a, m, d] = v.split('-').map(Number);
  return a && m && d ? new Date(a, m - 1, d) : new Date();
};
const aTexto = (f: Date) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;

export function CampoFecha({ etiqueta, valor, onCambiar, error }: PropsCampoFecha) {
  const cambio = (ev: DateTimePickerEvent, f?: Date) => {
    if (ev.type === 'set' && f) onCambiar(aTexto(f));
  };
  return (
    <View style={{ gap: 4 }}>
      <Text>{etiqueta}</Text>
      {Platform.OS === 'ios' ? (
        <View style={{ alignItems: 'flex-start' }}>
          <DateTimePicker value={aFecha(valor)} mode="date" display="compact" onChange={cambio} />
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${fechaCorta(valor)}. Cambiar fecha`}
          onPress={() => DateTimePickerAndroid.open({ value: aFecha(valor), mode: 'date', onChange: cambio })} style={e.campo}>
          <Text>{valor ? fechaCorta(valor) : 'Seleccionar fecha'}</Text>
        </Pressable>
      )}
      {error ? <Text style={{ color: '#C62828' }}>{error}</Text> : null}
    </View>
  );
}

const e = StyleSheet.create({
  campo: { minHeight: 48, borderWidth: 1, borderColor: colores.borde, borderRadius: radio, paddingHorizontal: espacio.m, justifyContent: 'center' },
});
