import { api } from './api';

export type MensajeChat = {
    id: string;
    mensajeId: number;
    autor: 'yo' | 'contacto';
    texto: string;
    fecha: string;
    leido: boolean;
};

export type Conversacion = {
    id: string;
    ventaId: number;
    contacto: {
        nombre: string;
        rol: string;
    };
    leidoHasta?: string | null;
    mensajes: MensajeChat[];
};

const MESES_CORTOS = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export function formatearFechaMensaje(iso?: string): string {
    if (!iso) return '';
    const fecha = new Date(iso);
    if (isNaN(fecha.getTime())) return '';

    const ahora = new Date();
    const hoyInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const ayerInicio = new Date(hoyInicio);
    ayerInicio.setDate(ayerInicio.getDate() - 1);

    if (fecha >= hoyInicio) {
        const hh = String(fecha.getHours()).padStart(2, '0');
        const mm = String(fecha.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
    }

    if (fecha >= ayerInicio) {
        return 'Ayer';
    }

    return `${fecha.getDate()} ${MESES_CORTOS[fecha.getMonth()]}`;
}

export async function obtenerConversaciones(): Promise<Conversacion[]> {
    const r = await api<any>('/api/mensajeria');
    return (Array.isArray(r) ? r : r?.data ?? []) as Conversacion[];
}

export async function enviarMensajeVenta(ventaId: number, texto: string): Promise<MensajeChat> {
    const r = await api<any>(`/api/mensajeria/ventas/${ventaId}/mensajes`, {
        metodo: 'POST',
        cuerpo: { texto },
    });
    return (r?.data ?? r) as MensajeChat;
}

export async function marcarConversacionLeida(ventaId: number): Promise<void> {
    await api(`/api/mensajeria/ventas/${ventaId}/leer`, {
        metodo: 'PUT',
    });
}
