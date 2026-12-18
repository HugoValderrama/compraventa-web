import { useState } from 'react';
import { ConfirmarAccion } from '@/components/confirmar-ui';
import { HojaDespacho, type DatosDespacho } from '@/components/despacho-ui';
import { updateOrderStatus } from '@/services/pedidos';
import type { Pedido } from '@/types';
import { siguienteEstado } from '@/utils/pedidos';

// Lógica común (lista y detalle) para pasar un pedido al siguiente estado. Nunca salta ni retrocede.
// Retiro en taller: confirmación simple. Despacho -> Enviado: hoja con transportista y seguimiento obligatorios.
export function usarCambioEstado({ avisar, onActualizado }: { avisar: (texto: string) => void; onActualizado: (p: Pedido) => void }) {
  const [pendiente, setPendiente] = useState<Pedido | null>(null);
  const [paraEnviar, setParaEnviar] = useState<Pedido | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const pedirCambio = (p: Pedido) => {
    const siguiente = siguienteEstado(p.estado);
    if (!siguiente) return;
    if (siguiente === 'Enviado' && p.despacho.tipo === 'despacho') setParaEnviar(p);
    else setPendiente(p);
  };

  const confirmar = async () => {
    if (!pendiente || ocupado) return;
    const siguiente = siguienteEstado(pendiente.estado);
    if (!siguiente) return;
    setOcupado(true);
    try {
      onActualizado(await updateOrderStatus(pendiente.id, siguiente)); // PATCH /api/orders/:id/status
      setPendiente(null);
      avisar('Estado actualizado');
    } catch (err) {
      setPendiente(null);
      avisar(err instanceof Error ? err.message : 'No se pudo actualizar el estado');
    } finally {
      setOcupado(false);
    }
  };

  // Si falla, el error vuelve a la hoja (que lo muestra y se queda abierta).
  const guardarEnvio = async (datos: DatosDespacho) => {
    if (!paraEnviar) return;
    const nuevo = await updateOrderStatus(paraEnviar.id, 'Enviado', {
      ...paraEnviar.despacho,
      empresa: datos.empresa,
      seguimiento: datos.seguimiento,
      fechaEstimada: datos.fechaEstimada,
      ultimaActualizacion: new Date().toISOString(),
    });
    onActualizado(nuevo);
    setParaEnviar(null);
    avisar('Estado actualizado');
  };

  const siguientePendiente = pendiente ? siguienteEstado(pendiente.estado) : null;
  const nodos = (
    <>
      <ConfirmarAccion
        visible={Boolean(pendiente)}
        titulo="Cambiar estado del pedido"
        mensaje={pendiente ? `El pedido #${pendiente.id} pasará a ${siguientePendiente}. Esta acción no se puede deshacer.` : ''}
        ocupado={ocupado}
        onConfirmar={confirmar}
        onCancelar={() => setPendiente(null)}
      />
      {paraEnviar ? <HojaDespacho modo="enviar" pedido={paraEnviar} onCerrar={() => setParaEnviar(null)} onGuardar={guardarEnvio} /> : null}
    </>
  );

  return { pedirCambio, ocupado, nodos };
}
