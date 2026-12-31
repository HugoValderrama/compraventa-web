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

export function fechaChileAIso(fecha: string): string | undefined {
    const texto = fecha.trim();
    if (!texto) return undefined;

    const partes = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!partes) throw new Error('Usa el formato DD/MM/AAAA.');

    const [, dia, mes, anio] = partes;
    const iso = `${anio}-${mes}-${dia}`;
    const real = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== iso) {
        throw new Error('La fecha no existe.');
    }
    return iso;
}

export type ActualizarPerfilPayload = {
    nombre1: string;
    nombre2: string | null;
    apellido1: string;
    apellido2: string | null;
    fechaNacimiento: string;
};

export function separarNombreCompleto(nombreCompleto: string) {
    const p = nombreCompleto.trim().split(/\s+/);
    if (p.length < 2) throw new Error('Ingresa al menos un nombre y un apellido.');

    if (p.length === 2) {
        return { nombre1: p[0], nombre2: null, apellido1: p[1], apellido2: null };
    }
    return {
        nombre1: p[0],
        nombre2: p.slice(1, -2).join(' ') || null,
        apellido1: p[p.length - 2],
        apellido2: p[p.length - 1],
    };
}

export async function actualizarPerfil(datos: ActualizarPerfilPayload): Promise<void> {
    await api('/api/perfil', { metodo: 'PUT', cuerpo: datos });
}

export async function obtenerPerfilEditable(): Promise<ActualizarPerfilPayload> {
    const r = await api<any>('/api/perfil');
    const d = r?.data ?? r;
    return {
        nombre1: d.nombre1 ?? '',
        nombre2: d.nombre2 ?? null,
        apellido1: d.apellido1 ?? '',
        apellido2: d.apellido2 ?? null,
        fechaNacimiento: d.fechaNacimiento ?? '',
    };
}