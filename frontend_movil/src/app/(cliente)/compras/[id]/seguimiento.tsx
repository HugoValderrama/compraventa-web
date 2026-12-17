import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { useAvisoLocal } from '@/components/aviso-ui';
import { Tarjeta } from '@/components/base';
import { FilaDato, NumeroSeguimiento, PantallaCompra, PasosEnvio, SinCompra } from '@/components/detalle-ui';
import { EstadoVacio } from '@/components/estados-ui';
import { colores } from '@/constants/tema';
import { usarCompra } from '@/hooks/usar-compra';
import { fechaCorta, fechaHoraCorta } from '@/utils/fecha-corta';

// TODO: getTracking(id) -> GET /api/orders/:id/tracking cuando exista. Por ahora se usan los datos del despacho.
export default function SeguimientoCompra() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { compra, cargando, error, reintentar } = usarCompra(Number(id));
  const { avisar, nodo } = useAvisoLocal();

  const aMisCompras = () => router.navigate('/compras');
  const aDetalle = () => router.navigate({ pathname: '/compras/[id]', params: { id: String(id) } });

  const copiar = async (texto: string) => {
    try {
      await Clipboard.setStringAsync(texto);
      avisar('Copiado');
    } catch {
      avisar('No se pudo copiar');
    }
  };

  if (!compra) {
    return (
      <PantallaCompra aviso={nodo}>
        <SinCompra cargando={cargando} error={error} onReintentar={reintentar} onVolver={aMisCompras} />
      </PantallaCompra>
    );
  }

  const d = compra.despacho;

  if (d.tipo === 'retiro' || compra.estado === 'Cancelado') {
    return (
      <PantallaCompra aviso={nodo}>
        <EstadoVacio
          titulo={compra.estado === 'Cancelado' ? 'Esta compra fue cancelada' : 'Esta compra es con retiro en taller'}
          descripcion="No tiene seguimiento de envío."
          textoBoton="Volver al detalle"
          onPress={aDetalle}
        />
      </PantallaCompra>
    );
  }

  return (
    <PantallaCompra aviso={nodo}>
      <Tarjeta>
        <FilaDato etiqueta="Transporte" valor={d.empresa ?? 'Por asignar'} />
        <FilaDato
          etiqueta="N° de seguimiento"
          valor={d.seguimiento ? <NumeroSeguimiento numero={d.seguimiento} onCopiar={copiar} /> : 'Se asignará al despachar'}
        />
      </Tarjeta>

      <Tarjeta>
        <Text accessibilityRole="header" style={e.seccion}>Estado del envío</Text>
        <PasosEnvio estado={compra.estado} />
      </Tarjeta>

      <Tarjeta>
        <FilaDato etiqueta="Entrega estimada" valor={d.fechaEstimada ? fechaCorta(d.fechaEstimada) : '—'} />
        <FilaDato etiqueta="Última actualización" valor={d.ultimaActualizacion ? fechaHoraCorta(d.ultimaActualizacion) : '—'} />
        <FilaDato etiqueta="Ubicación actual" valor={d.ubicacionActual ?? '—'} />
      </Tarjeta>
    </PantallaCompra>
  );
}

const e = StyleSheet.create({
  seccion: { fontSize: 18, fontWeight: '700', color: colores.texto },
});
