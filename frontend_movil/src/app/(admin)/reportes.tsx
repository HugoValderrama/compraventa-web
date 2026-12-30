import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Boton, Campo, Tarjeta } from '@/components/base';
import { Estado, estilos as e } from '@/components/publicaciones-ui';
import { colores } from '@/constants/tema';
import { usarDatos } from '@/hooks/usar-datos';
import { API_URL, leerToken } from '@/services/api';

type Reporte = {
  titulo: string; subtitulo: string; columnas: string[]; filas: string[][];
  resumen: { etiqueta: string; valor: string }[];
};
const TIPOS = [['ventas', 'Ventas'], ['cotizaciones', 'Cotizaciones'], ['devoluciones', 'Devoluciones']] as const;
const esFecha = (t: string) => !t || /^\d{4}-\d{2}-\d{2}$/.test(t);

export default function Reportes() {
  const [tipo, setTipo] = useState<string>('ventas');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [consulta, setConsulta] = useState('');
  const [aviso, setAviso] = useState('');
  const [exportando, setExportando] = useState(false);
  const { datos, error, recargar } = usarDatos<Reporte>(`/api/admin/reportes/${tipo}${consulta}`, true);
  const reporte = datos && !error ? datos : null;

  const armarConsulta = () => {
    const p = [desde && `desde=${desde}`, hasta && `hasta=${hasta}`].filter(Boolean).join('&');
    return p ? `?${p}` : '';
  };

  const exportar = async () => {
    setExportando(true);
    setAviso('');
    try {
      const { File, Paths } = await import('expo-file-system');
      const archivo = await File.downloadFileAsync(
        `${API_URL}/api/admin/reportes/${tipo}/pdf${consulta}`,
        new File(Paths.cache, `reporte-${tipo}.pdf`),
        { headers: { Authorization: `Bearer ${await leerToken()}` }, idempotent: true },
      );
      await Sharing.shareAsync(archivo.uri, { mimeType: 'application/pdf' });
    } catch {
      setAviso('No se pudo exportar el PDF.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <ScrollView style={e.fondo} contentContainerStyle={e.lista} keyboardShouldPersistTaps="handled">
      <Tarjeta>
        <Text>Tipo de reporte</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TIPOS.map(([valor, texto]) => (
            <Pressable key={valor} accessibilityRole="button" accessibilityState={{ selected: tipo === valor }}
              onPress={() => setTipo(valor)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10,
                borderWidth: tipo === valor ? 2 : 1, borderColor: tipo === valor ? colores.primario : colores.borde }}>
              <Text>{texto}</Text>
            </Pressable>
          ))}
        </View>
        <Campo etiqueta="Desde (aaaa-mm-dd)" value={desde} onChangeText={setDesde} maxLength={10} />
        <Campo etiqueta="Hasta (aaaa-mm-dd)" value={hasta} onChangeText={setHasta} maxLength={10} />
        {!!aviso && <Text style={{ color: '#C62828' }}>{aviso}</Text>}
        <Boton texto="Aplicar filtros" onPress={() => {
          if (!esFecha(desde) || !esFecha(hasta)) return setAviso('Escribe las fechas como aaaa-mm-dd.');
          setAviso('');
          setConsulta(armarConsulta());
        }} />
        <Boton secundario texto="Limpiar filtros" onPress={() => { setDesde(''); setHasta(''); setConsulta(''); setAviso(''); }} />
      </Tarjeta>
      {!reporte ? <Estado error={error} recargar={recargar} /> : (
        <>
          <Text style={e.seccion}>{reporte.titulo} · {reporte.subtitulo}</Text>
          {reporte.resumen.map((r) => (
            <Tarjeta key={r.etiqueta}>
              <Text style={e.gris}>{r.etiqueta}</Text>
              <Text style={e.titulo}>{r.valor}</Text>
            </Tarjeta>
          ))}
          <Tarjeta>
            <Text style={e.titulo}>Detalle</Text>
            {!reporte.filas.length && <Text style={e.gris}>No hay datos en este periodo.</Text>}
            {reporte.filas.slice(0, 50).map((fila, i) => (
              <View key={i} style={{ borderBottomWidth: 1, borderColor: colores.borde, paddingBottom: 8 }}>
                {fila.map((celda, j) => <Text key={j}>{reporte.columnas[j]}: {celda}</Text>)}
              </View>
            ))}
            {reporte.filas.length > 50 && <Text style={e.gris}>Se muestran 50 filas. El PDF trae el resto.</Text>}
          </Tarjeta>
          <Boton secundario texto={exportando ? 'Exportando…' : 'Exportar PDF'} deshabilitado={exportando} onPress={exportar} />
        </>
      )}
    </ScrollView>
  );
}