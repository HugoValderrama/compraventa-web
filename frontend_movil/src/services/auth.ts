import { api, guardarToken } from './api';
import type { Rol, Usuario } from '@/types';

const ROL: Record<string, Rol> = { Administrador: 'admin', Emprendedor: 'emprendedor', Cliente: 'cliente' };

// POST /api/auth/login { run, clave } -> { run, nombre, apellido, rol, token }
export async function login(run: string, clave: string): Promise<Usuario> {
  const r = await api<any>('/api/auth/login', { metodo: 'POST', auth: false, cuerpo: { run, clave } });
  const d = r?.data ?? r;
  const rol = ROL[d?.rol];
  if (!d?.token || !rol) throw new Error('Respuesta de inicio de sesión inesperada.');
  await guardarToken(d.token);
  return { id: d.run, nombre: `${d.nombre} ${d.apellido}`.trim(), roles: [rol] };
}