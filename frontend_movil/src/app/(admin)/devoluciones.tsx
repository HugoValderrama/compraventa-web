import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text } from 'react-native';
import { HojaInferior } from '@/components/base';
import { aviso, Btn, C, s, Selector, Tarj } from '@/components/lg';
import { colores } from '@/constants/tema';
import { api, USAR_API } from '@/services/api';

type Devolucion = {
  id: number; estado: string; motivo: string; cantidad: number; montoReembolso: number;
  ventaId: number; productoNombre: string; fecha: string; clienteNombre: string;
};
type Accion = { d: Devolucion; ruta: 'aprobar' | 'rechazar' };

const pesos = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;
const fecha = (f: string) => f.slice(0, 10).split('-').reverse().join('-');

export default function Devoluciones() {
  const [estado, setEstado] = useState('Pendiente');
  const [lista, setLista] = useState<Devolucion[] | null>(null);
  const [error, setError] = useState('');
  const [accion, setAccion] = useState<Accion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const pedido = useRef(0);

  const cargar = useCallback(() => {
    if (!USAR_API) return;
    const actual = ++pedido.current;
    setError('');
    setLista(null);
    const filtro = estado === 'Todas' ? '' : `?estado=${estado.toLowerCase()}`;
    api<Devolucion[]>(`/api/admin/devoluciones${filtro}`)
      .then((d) => { if (actual === pedido.current) setLista(d); })
      .catch((e) => { if (actual === pedido.current) setError(e.message); });
  }, [estado]);
  useFocusEffect(cargar);

  const confirmar = async () => {
    if (!accion || ocupado) return;
    setOcupado(true);
    try {
      await api(`/api/admin/devoluciones/${accion.d.id}/${accion.ruta}`, { metodo: 'POST' });
    } catch (e) {
      aviso(e);
    } finally {
      setAccion(null);
      setOcupado(false);
      cargar();
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Tarj>
        <Selector label="Estado" valor={estado} opciones={['Pendiente', 'Aprobada', 'Rechazada', 'Todas']} on={setEstado} />
      </Tarj>
      {!USAR_API ? (
        <Tarj><Text style={s.detalle}>Activa la API para ver devoluciones.</Text></Tarj>
      ) : error ? (
        <Tarj>
          <Text style={{ color: C.rojo }}>{error}</Text>
          <Btn t="Reintentar" tipo="borde" on={cargar} />
        </Tarj>
      ) : lista === null ? <ActivityIndicator color="#fff" /> : lista.length === 0 && (
        <Tarj><Text style={s.detalle}>No hay devoluciones para mostrar.</Text></Tarj>
      )}
      {lista?.map((d) => (
        <Tarj key={d.id}>
          <Text style={s.nombre}>Devolución #{d.id} · {pesos(d.montoReembolso)}</Text>
          <Text style={s.detalle}>{d.cantidad} × {d.productoNombre} · Venta #{d.ventaId}</Text>
          <Text style={s.detalle}>{d.clienteNombre} · {fecha(d.fecha)} · {d.estado}</Text>
          <Text style={s.detalle}>Motivo: {d.motivo}</Text>
          {d.estado !== 'Aprobada' && d.estado !== 'Rechazada' && (
            <>
              <Btn t="Aprobar" on={() => setAccion({ d, ruta: 'aprobar' })} />
              <Btn t="Rechazar" tipo="borde" on={() => setAccion({ d, ruta: 'rechazar' })} />
            </>
          )}
        </Tarj>
      ))}

      <HojaInferior visible={accion !== null} onCerrar={() => setAccion(null)}>
        <Text style={s.nombre}>
          ¿{accion?.ruta === 'aprobar' ? 'Aprobar' : 'Rechazar'} la devolución #{accion?.d.id}?
        </Text>
        <Text style={s.detalle}>
          {accion?.ruta === 'aprobar' ? `Reembolso de ${pesos(accion.d.montoReembolso)} y el stock se repone. ` : ''}No se puede deshacer.
        </Text>
        <Btn t={ocupado ? 'Guardando...' : 'Confirmar'} on={confirmar} />
        <Btn t="Cancelar" tipo="borde" on={() => setAccion(null)} />
      </HojaInferior>
    </ScrollView>
  );
}
