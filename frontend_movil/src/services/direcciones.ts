import { api } from './api';

export type DireccionItem = {
  id: number;
  alias?: string;
  calle: string;
  numero: number;
  departamento?: string | null;
  codigoPostal: number;
  comunaId: number;
  comuna: string;
  provinciaId?: number;
  provincia?: string;
  regionId?: number;
  region: string;
};

export type DireccionPayload = {
  calle: string;
  numero: number;
  departamento?: string | null;
  comunaId: number;
  codigoPostal: number;
};

export type OpcionUbicacion = {
  id: number;
  nombre: string;
};

export function separarCalleYNumero(texto: string): { calle: string; numero: number } {
  const limpio = texto.trim();
  const match = limpio.match(/^(.*?)\s+(\d+)$/);
  if (match) {
    return { calle: match[1].trim(), numero: parseInt(match[2], 10) };
  }
  return { calle: limpio, numero: 1 };
}

export async function obtenerDirecciones(): Promise<DireccionItem[]> {
  const r = await api<any>('/api/direcciones');
  return (Array.isArray(r) ? r : r?.data ?? []) as DireccionItem[];
}

export async function crearDireccion(payload: DireccionPayload): Promise<void> {
  await api('/api/direcciones', { metodo: 'POST', cuerpo: payload });
}

export async function actualizarDireccion(id: number, payload: DireccionPayload): Promise<void> {
  await api(`/api/direcciones/${id}`, { metodo: 'PUT', cuerpo: payload });
}

export async function eliminarDireccion(id: number): Promise<void> {
  await api(`/api/direcciones/${id}`, { metodo: 'DELETE' });
}

// UbicacionesController.cs
export async function obtenerRegiones(): Promise<OpcionUbicacion[]> {
  const r = await api<any>('/api/ubicaciones/regiones', { auth: false });
  return (Array.isArray(r) ? r : r?.data ?? []) as OpcionUbicacion[];
}

export async function obtenerComunasPorRegion(regionId: number): Promise<OpcionUbicacion[]> {
  const rProv = await api<any>(`/api/ubicaciones/regiones/${regionId}/provincias`, { auth: false });
  const provincias = (Array.isArray(rProv) ? rProv : rProv?.data ?? []) as OpcionUbicacion[];

  const listasComunas = await Promise.all(
      provincias.map(async (prov) => {
        const rCom = await api<any>(`/api/ubicaciones/provincias/${prov.id}/comunas`, { auth: false });
        return (Array.isArray(rCom) ? rCom : rCom?.data ?? []) as OpcionUbicacion[];
      })
  );

  return listasComunas.flat().sort((a, b) => a.nombre.localeCompare(b.nombre));
}
