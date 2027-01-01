import { api } from './api';
import { obtenerConversaciones } from './mensajeria';
import { obtenerMiEmpresa } from './perfil';

export type ResumenPanelEmprendedor = {
    nombreTienda: string;
    ventasMesMonto: number;
    ventasMesCantidad: number;
    porPreparar: number;
    cotizacionesNuevas: number;
    calificacionPromedio: number | null;
    calificacionTotal: number;
    preguntasPendientes: number;
    mensajesSinLeer: number;
};

const MESES_LARGO = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function nombreMesActual(): string {
    return MESES_LARGO[new Date().getMonth()];
}

export function formatearPesos(monto: number): string {
    const redondeado = Math.round(monto);
    return '$' + redondeado.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

async function todosLosPedidos(): Promise<any[]> {
    const todos: any[] = [];
    for (let pagina = 1; ; pagina++) {
        const r = await api<any>(`/api/pedidos?pagina=${pagina}&tamano=100`);
        todos.push(...r.items);
        if (!r.items.length || todos.length >= r.total) return todos;
    }
}

export async function obtenerResumenEmprendedor(
    nombreFallback: string
): Promise<ResumenPanelEmprendedor> {
    const [empresa, itemsPedidos, cotizacionesResp, conversaciones, dashboard, calificaciones] = await Promise.all([
        obtenerMiEmpresa().catch(() => null),
        todosLosPedidos().catch(() => [] as any[]),
        api<any>('/api/cotizaciones-recibidas?estado=Solicitada').catch(() => []),
        obtenerConversaciones().catch(() => []),
        api<any>('/api/emprendedor/dashboard').catch(() => null), api<any>('/api/emprendedor/calificaciones').catch(() => null),
    ]);

    const listaCotizaciones: any[] = Array.isArray(cotizacionesResp)
        ? cotizacionesResp
        : cotizacionesResp?.data ?? [];

    const ahora = new Date();
    const mesActual = ahora.getMonth();
    const anioActual = ahora.getFullYear();

    let ventasMesMonto = 0;
    let ventasMesCantidad = 0;
    let porPreparar = 0;

    for (const p of itemsPedidos) {
        const estado = String(p?.estadoPedido ?? '').toLowerCase();
        const cancelado = /cancelad|anulad/.test(`${estado} ${p?.estadopago ?? ''}`.toLowerCase());

        if (!cancelado && (estado === 'recibido' || estado === 'en preparación')) {
            porPreparar++;
        }

        const fecha = new Date(p?.fechaventa);
        const esEsteMes = fecha.getMonth() === mesActual && fecha.getFullYear() === anioActual;

        if (esEsteMes && p?.estadopago === "Pagada") {
            ventasMesCantidad++;
            ventasMesMonto += Number(p?.totalconiva ?? 0);
        }
    }

    let mensajesSinLeer = 0;
    for (const conv of conversaciones) {
        mensajesSinLeer += conv.mensajes.filter(
            (m) => m.autor === 'contacto' && !m.leido
        ).length;
    }

    return {
        nombreTienda: empresa?.razonSocial?.trim() || nombreFallback || 'Mi tienda',
        ventasMesMonto,
        ventasMesCantidad,
        porPreparar,
        cotizacionesNuevas: listaCotizaciones.length,
        calificacionPromedio: calificaciones?.promedio ?? null,
        calificacionTotal: calificaciones?.total ?? 0,
        preguntasPendientes: Number(dashboard?.preguntasPendientes ?? 0),
        mensajesSinLeer,
    };
}
