import type { Notificacion } from '@/types';
// TODO: conectar API (GET /api/notifications)
export const getNotifications = async (): Promise<Notificacion[]> => [
  { id: 1, tipo: 'pedido_estado', titulo: 'Pedido recibido', detalle: 'Tu pedido 1001 fue recibido', fecha: '2026-12-10T12:00:00', leida: false, ruta: '/compras/1001' },
];
