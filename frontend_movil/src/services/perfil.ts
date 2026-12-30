import { api } from './api';

export type PerfilDetalle = {
    id: string;
    run: string;
    nombres: string;
    apellidos: string;
    fechaNacimiento: string;
    fechaRegistro: string;
    direccionPrincipal: string;
    correos: string[];
    telefonos: string[];
    roles: string[];
};

export type EmpresaDetalle = {
    rut: string;
    razonSocial: string;
    giro: string;
    paginaWeb?: string | null;
    direccionLocalId?: number | null;
    direccionLocal?: string | null;
};

export async function obtenerMiEmpresa(): Promise<EmpresaDetalle | null> {
    const r = await api<any>('/api/perfil/empresa');
    return (r?.data ?? null) as EmpresaDetalle | null;
}


export async function obtenerMiPerfil(): Promise<PerfilDetalle> {
    const r = await api<any>('/api/users/me');
    return (r?.data ?? r) as PerfilDetalle;
}

export function formatearFechaChile(iso?: string): string {
    if (!iso) return 'No registrada';
    const partes = iso.split('T')[0].split('-');
    if (partes.length !== 3) return iso;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export function obtenerAnio(iso?: string): string {
    if (!iso) return '';
    return iso.split('-')[0] ?? '';
}
