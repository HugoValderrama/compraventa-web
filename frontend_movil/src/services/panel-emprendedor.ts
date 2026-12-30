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

export async function obtenerResumenEmprendedor(
    nombreFallback: string
): Promise<ResumenPanelEmprendedor> {
    const [empresa, pedidosResp, cotizacionesResp, conversaciones] = await Promise.all([
        obtenerMiEmpresa().catch(() => null),
        api<any>('/api/pedidos?pagina=1&tamano=100').catch(() => null),
        api<any>('/api/cotizaciones-recibidas?estado=Solicitada').catch(() => []),
        obtenerConversaciones().catch(() => []),
    ]);

    const itemsPedidos: any[] =
        pedidosResp?.items ??
        pedidosResp?.data?.items ??
        (Array.isArray(pedidosResp) ? pedidosResp : []);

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
        const estado = String(p?.estadoEnvio ?? p?.estado ?? '').toLowerCase();
        if (estado === 'recibido' || estado === 'en preparación' || estado === 'en preparacion') {
            porPreparar++;
        }

        const fechaRaw = p?.fecha ?? p?.fechaVenta ?? p?.fechaventa;
        const fecha = fechaRaw ? new Date(fechaRaw) : null;
        const esEsteMes =
            fecha &&
            !isNaN(fecha.getTime()) &&
            fecha.getMonth() === mesActual &&
            fecha.getFullYear() === anioActual;

        const cancelado = estado === 'cancelado';
        const pagado = p?.pagado !== false;

        if (esEsteMes && !cancelado && pagado) {
            ventasMesCantidad++;
            ventasMesMonto += Number(p?.total ?? p?.montoTotal ?? 0);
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
        calificacionPromedio: null,
        calificacionTotal: 0,
        preguntasPendientes: 0,
        mensajesSinLeer,
    };
}
