import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Btn, C, s, Tarj } from '@/components/lg';
import { colores } from '@/constants/tema';
import { listarUsuarios } from '@/services/admin-usuarios';
import { api, USAR_API } from '@/services/api';

const pedir = (r: string) => api<any>(`/api/admin/dashboard/${r}`).then((x) => x?.data ?? x);
const cargar = async () => {
  const [com, ope, cal, usuarios] = await Promise.all([
    pedir('comercial'), pedir('operativo'), pedir('calidad'), listarUsuarios(),
  ]);
  return { com, ope, cal, usuarios: usuarios.length };
};

const num = (n: number) => String(Math.round(n * 10) / 10).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pesos = (n: number) => `$${num(Math.round(n))}`;

const MENU = [
  ['Gestión de usuarios', 'usuarios'], ['Categorías', 'categorias'], ['Productos y servicios', 'publicaciones'],
  ['Ventas y pedidos', 'ventas'], ['Devoluciones', 'devoluciones'], ['Reportes', 'reportes'], ['Moderación', 'moderacion'],
];

function Barras({ titulo, datos, formato = num }: { titulo: string; datos: [string, number][]; formato?: (n: number) => string }) {
  const max = Math.max(1, ...datos.map(([, v]) => v));
  return (
    <Tarj>
      <Text style={s.nombre}>{titulo}</Text>
      {datos.length === 0 && <Text style={s.detalle}>Sin datos en el período.</Text>}
      {datos.map(([etiqueta, valor], i) => (
        <View key={`${etiqueta}-${i}`} style={{ gap: 3 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={[s.detalle, { flex: 1 }]}>{etiqueta}</Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.texto }}>{formato(valor)}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.suave }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: C.azul, width: `${(valor / max) * 100}%` }} />
          </View>
        </View>
      ))}
    </Tarj>
  );
}

const Cifra = ({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) => (
  <View style={[s.tarj, { flexBasis: '47%', flexGrow: 1, gap: 4 }]}>
    <Text style={s.detalle}>{titulo}</Text>
    <Text style={{ fontSize: 20, fontWeight: '700', color: C.texto }}>{valor}</Text>
    <Text style={s.detalle}>{nota}</Text>
  </View>
);

export default function Panel() {
  const [datos, setDatos] = useState<Awaited<ReturnType<typeof cargar>> | null>(null);
  const [error, setError] = useState('');
  const recargar = useCallback(() => {
    if (!USAR_API) return;
    setError('');
    cargar().then(setDatos).catch((e) => setError(e.message));
  }, []);
  useFocusEffect(recargar);
  const [vista, setVista] = useState('Comercial');
  const { com, ope, cal } = datos ?? {};
  const variacion = com?.variacionMensual.porcentaje;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      {error ? (
        <Tarj>
          <Text style={{ color: C.rojo }}>{error}</Text>
          <Btn t="Reintentar" tipo="borde" on={recargar} />
        </Tarj>
      ) : !datos && (
        <Tarj>
          {USAR_API ? <ActivityIndicator color={C.azul} /> : <Text style={s.detalle}>Activa la API para ver las cifras.</Text>}
        </Tarj>
      )}
      {datos && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Cifra titulo="Ventas del mes" valor={pesos(com.variacionMensual.mesActual)} nota={variacion == null ? 'Sin mes anterior' : `${variacion}% vs. anterior`} />
          <Cifra titulo="Usuarios" valor={num(datos.usuarios)} nota="Sin administradores" />
          <Cifra titulo="En preparación" valor={num(ope.enPreparacion)} nota={`${ope.totalEnvios} envíos en 12 meses`} />
          <Cifra titulo="Sin responder +48 h" valor={num(cal.sinResponder48h.preguntas + cal.sinResponder48h.mensajes)} nota="Preguntas y mensajes" />
        </View>
      )}

      <Tarj>
        {MENU.map(([texto, ruta]) => (
          <Pressable key={ruta} accessibilityRole="button" onPress={() => router.navigate(`/(admin)/${ruta}` as Href)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 }}>
            <Text style={{ fontSize: 15, color: C.texto }}>{texto}</Text>
            <Text style={{ color: C.azul }}>›</Text>
          </Pressable>
        ))}
      </Tarj>

      {datos && (
        <>
          <Tarj>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['Comercial', 'Operativo', 'Calidad'].map((v) => (
                <Btn key={v} t={v} flex tipo={vista === v ? 'primario' : 'borde'} on={() => setVista(v)} />
              ))}
            </View>
          </Tarj>
          {vista === 'Comercial' && (
            <>
              <Barras titulo="Ingresos por mes (12 meses)" formato={pesos} datos={com.ingresosPorMes.map((x: any) => [x.mes, x.ingresos])} />
              <Barras titulo="Productos con más ingresos" formato={pesos} datos={com.topProductos.slice(0, 5).map((x: any) => [x.nombre, x.ingresos])} />
              <Barras titulo="Mejores vendedores" formato={pesos} datos={com.topVendedores.slice(0, 5).map((x: any) => [x.nombre, x.ingresos])} />
              <Barras titulo="Ingresos por medio de pago" formato={pesos} datos={com.ingresosPorMedioPago.map((x: any) => [x.tipo, x.ingresos])} />
            </>
          )}
          {vista === 'Operativo' && (
            <>
              <Barras titulo="Pedidos por estado" datos={ope.pedidosPorEstado.map((x: any) => [x.estado, x.cantidad])} />
              <Barras titulo="Envíos por transporte" datos={ope.enviosPorTransporte.map((x: any) => [x.transporte, x.envios])} />
              <Barras titulo="Horas promedio en tránsito" datos={ope.transitoPorTransporte.map((x: any) => [x.transporte, x.horasPromedio])} />
              <Barras titulo="Regiones con envíos de más de 10 kg" datos={ope.regionesEnviosPesados.map((x: any) => [x.region, x.envios])} />
            </>
          )}
          {vista === 'Calidad' && (
            <>
              <Barras titulo={`Calificaciones (promedio ${cal.puntuacionPromedio ?? 0})`} datos={cal.distribucionPuntuaciones.map((x: any) => [`${x.puntuacion} ★`, x.cantidad])} />
              <Barras titulo="Emprendedores peor calificados" datos={cal.emprendedoresPeorCalificados.slice(0, 5).map((x: any) => [x.nombre, x.promedio])} />
              <Barras titulo="Stock crítico (unidades)" datos={cal.stockCritico.slice(0, 8).map((x: any) => [x.nombre, x.stock])} />
              <Tarj>
                <Text style={s.nombre}>Devoluciones aprobadas: {cal.devoluciones.aprobadas}</Text>
                <Text style={s.detalle}>{pesos(cal.devoluciones.montoReembolsado)} reembolsados · {cal.devoluciones.tasaPorcentual}% de las ventas</Text>
              </Tarj>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}
