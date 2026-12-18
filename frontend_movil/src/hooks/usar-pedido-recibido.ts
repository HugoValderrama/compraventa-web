import { useEffect, useState } from 'react';
import { getReceivedOrder } from '@/services/pedidos';
import type { Pedido } from '@/types';

// Pedido recibido por el emprendedor. pedido = null y sin error -> "Pedido no encontrado" (también si no es de sus productos).
export function usarPedidoRecibido(id: number) {
  const [estado, setEstado] = useState<{ pedido: Pedido | null; cargando: boolean; error: boolean }>({ pedido: null, cargando: true, error: false });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    setEstado({ pedido: null, cargando: true, error: false });
    getReceivedOrder(id) // GET /api/orders/:id (404 si no es de sus productos)
      .then((pedido) => { if (activo) setEstado({ pedido: pedido ?? null, cargando: false, error: false }); })
      .catch(() => { if (activo) setEstado({ pedido: null, cargando: false, error: true }); });
    return () => { activo = false; };
  }, [id, intento]);

  return {
    ...estado,
    reintentar: () => setIntento((n) => n + 1),
    reemplazar: (pedido: Pedido) => setEstado({ pedido, cargando: false, error: false }),
  };
}
