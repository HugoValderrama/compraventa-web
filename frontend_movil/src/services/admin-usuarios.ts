import { api, USAR_API } from './api';

export type RolGestionable = 'Cliente' | 'Emprendedor';

export type UsuarioAdmin = {
  run: string;
  nombre1: string;
  nombre2?: string | null;
  apellido1: string;
  apellido2?: string | null;
  fechaNacimiento: string; // AAAA-MM-DD
  fechaRegistro: string;
  roles: RolGestionable[];
  correos: string[];
  telefonos: string[]; // con +56
};

export type NuevoUsuario = {
  run: string;
  nombre1: string;
  nombre2?: string;
  apellido1: string;
  apellido2?: string;
  correo: string;
  telefono: string; // 8 dígitos, sin +569
  fechanac: string; // AAAA-MM-DD
  clave: string;
  confirmarClave: string;
  rol: RolGestionable;
};

export type CambiosUsuario = Pick<
  UsuarioAdmin,
  'nombre1' | 'nombre2' | 'apellido1' | 'apellido2' | 'fechaNacimiento' | 'correos' | 'telefonos'
>;

const BASE = '/api/admin/usuarios';
const ruta = (run: string) => `${BASE}/${encodeURIComponent(run)}`;

// El backend envuelve la respuesta en { data }.
async function pedir<T>(url: string, opciones?: Parameters<typeof api>[1]): Promise<T> {
  if (!USAR_API) throw new Error('Activa la API (EXPO_PUBLIC_USAR_API=1).');
  const r = await api<any>(url, opciones);
  return (r?.data ?? r) as T;
}

export const listarUsuarios = () => pedir<UsuarioAdmin[]>(BASE);
export const obtenerUsuario = (run: string) => pedir<UsuarioAdmin>(ruta(run));
export const crearUsuario = (datos: NuevoUsuario) =>
  pedir<UsuarioAdmin>(BASE, { metodo: 'POST', cuerpo: datos });
export const actualizarUsuario = (run: string, datos: CambiosUsuario) =>
  pedir<UsuarioAdmin>(ruta(run), { metodo: 'PUT', cuerpo: datos });
export const eliminarUsuario = (run: string) =>
  pedir<unknown>(ruta(run), { metodo: 'DELETE' });
