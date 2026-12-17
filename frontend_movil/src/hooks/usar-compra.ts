import { useEffect, useState } from 'react';
import { getOrder } from '@/services/pedidos';
import type { Pedido } from '@/types';

// Carga una compra por id. compra = null y sin error -> "Compra no encontrada".
// TODO: la API debe responder 404 si la compra no es del usuario (aquí el mock no filtra por dueño).
export function usarCompra(id: number) {
  const [estado, setEstado] = useState<{ compra: Pedido | null; cargando: boolean; error: boolean }>({ compra: null, cargando: true, error: false });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    setEstado({ compra: null, cargando: true, error: false });
    getOrder(id) // GET /api/orders/:id
      .then((compra) => { if (activo) setEstado({ compra: compra ?? null, cargando: false, error: false }); })
      .catch(() => { if (activo) setEstado({ compra: null, cargando: false, error: true }); });
    return () => { activo = false; };
  }, [id, intento]);

  return { ...estado, reintentar: () => setIntento((n) => n + 1) };
}
