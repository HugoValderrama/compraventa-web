import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { HojaInferior } from '@/components/base';
import { aviso, Btn, C, s, Selector, Tarj } from '@/components/lg';
import { colores } from '@/constants/tema';
import { api, USAR_API } from '@/services/api';

type Venta = {
  idventa: number; clienteNombre: string; fechaventa: string;
  totalAPagar: number; estadopago: string; estadoEnvio?: string | null;
};
type Pagina = { total: number; items: Venta[] };

const TAMANO = 10;
const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
const fecha = (f: string) => f.slice(0, 10).split('-').reverse().join('-');

export default function Ventas() {
  const [estado, setEstado] = useState('Pendiente');
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<Pagina | null>(null);
  const [error, setError] = useState('');
  const [elegida, setElegida] = useState<Venta | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const pedido = useRef(0);

  const cargar = useCallback(() => {
    if (!USAR_API) return;
    const actual = ++pedido.current;
    setError('');
    setDatos(null);
    const filtro = estado === 'Todas' ? '' : `&estadoPago=${estado}`;
    api<Pagina>(`/api/admin/ventas?pagina=${pagina}&tamano=${TAMANO}${filtro}`)
      .then((d) => { if (actual === pedido.current) setDatos(d); })
      .catch((e) => { if (actual === pedido.current) setError(e.message); });
  }, [estado, pagina]);
  useFocusEffect(cargar);

  const pagar = async () => {
    if (!elegida || ocupado) return;
    setOcupado(true);
    try {
      await api(`/api/admin/ventas/${elegida.idventa}/estado-pago`, { metodo: 'PUT', cuerpo: { estado: 'Pagada' } });
    } catch (e) {
      aviso(e);
    } finally {
      setElegida(null);
      setOcupado(false);
      cargar();
    }
  };

  const paginas = Math.max(1, Math.ceil((datos?.total ?? 0) / TAMANO));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Tarj>
        <Selector label="Estado de pago" valor={estado} opciones={['Pendiente', 'Pagada', 'Cancelada', 'Todas']}
          on={(v: string) => { setEstado(v); setPagina(1); }} />
      </Tarj>
      {!USAR_API ? (
        <Tarj><Text style={s.detalle}>Activa la API para ver ventas.</Text></Tarj>
      ) : error ? (
        <Tarj>
          <Text style={{ color: C.rojo }}>{error}</Text>
          <Btn t="Reintentar" tipo="borde" on={cargar} />
        </Tarj>
      ) : datos === null ? <ActivityIndicator color="#fff" /> : datos.items.length === 0 && (
        <Tarj><Text style={s.detalle}>No hay ventas para mostrar.</Text></Tarj>
      )}
      {datos?.items.map((v) => (
        <Tarj key={v.idventa}>
          <Text style={s.nombre}>Venta #{v.idventa} · {pesos(v.totalAPagar)}</Text>
          <Text style={s.detalle}>{v.clienteNombre} · {fecha(v.fechaventa)}</Text>
          <Text style={s.detalle}>Pago: {v.estadopago} · Envío: {v.estadoEnvio ?? 'Sin despacho'}</Text>
          {v.estadopago === 'Pendiente' && <Btn t="Marcar como pagada" on={() => setElegida(v)} />}
        </Tarj>
      ))}
      {datos && paginas > 1 && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn t="Anterior" tipo="borde" flex on={() => setPagina((p) => Math.max(1, p - 1))} />
          <Btn t="Siguiente" tipo="borde" flex on={() => setPagina((p) => Math.min(paginas, p + 1))} />
        </View>
      )}
      {datos && paginas > 1 && <Text style={{ color: '#fff', textAlign: 'center' }}>Página {pagina} de {paginas}</Text>}

      <HojaInferior visible={elegida !== null} onCerrar={() => setElegida(null)}>
        <Text style={s.nombre}>¿Confirmas el pago de {elegida && pesos(elegida.totalAPagar)}?</Text>
        <Text style={s.detalle}>Venta #{elegida?.idventa} de {elegida?.clienteNombre}. No se puede volver a Pendiente.</Text>
        <Btn t={ocupado ? 'Guardando...' : 'Confirmar pago'} on={pagar} />
        <Btn t="Cancelar" tipo="borde" on={() => setElegida(null)} />
      </HojaInferior>
    </ScrollView>
  );
}
