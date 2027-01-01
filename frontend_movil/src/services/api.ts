import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Configurable por entorno: EXPO_PUBLIC_API_URL=http://192.168.x.x:7173
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:7173').replace(/\/$/, '');
export const USAR_API = !__DEV__ || process.env.EXPO_PUBLIC_USAR_API !== "0";
const TIMEOUT_MS = 15000;
const CLAVE_TOKEN = 'token';

// SecureStore no existe en web: ahí se usa AsyncStorage.
const web = Platform.OS === 'web';
export const guardarToken = (t: string) =>
  web ? AsyncStorage.setItem(CLAVE_TOKEN, t) : SecureStore.setItemAsync(CLAVE_TOKEN, t);
export const leerToken = () =>
  web ? AsyncStorage.getItem(CLAVE_TOKEN) : SecureStore.getItemAsync(CLAVE_TOKEN);
export const borrarToken = () =>
  web ? AsyncStorage.removeItem(CLAVE_TOKEN) : SecureStore.deleteItemAsync(CLAVE_TOKEN);

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// El contexto registra aquí qué hacer ante un 401 (cerrar sesión).
let alExpirar: (() => void) | null = null;
export const registrarAlExpirar = (fn: () => void) => { alExpirar = fn; };
export const expirarSesion = async () => { await borrarToken(); alExpirar?.(); };

// El backend responde errores en varios formatos: { error }, { message }, ProblemDetails
// ({ title, detail, errors }) o cuerpo vacío (401/403).
function mensajeDeError(status: number, cuerpo: any): string {
  if (cuerpo && typeof cuerpo === 'object') {
    if (typeof cuerpo.error === 'string') return cuerpo.error;
    if (typeof cuerpo.message === 'string') return cuerpo.message;
    if (cuerpo.errors && typeof cuerpo.errors === 'object') {
      const primero = Object.values(cuerpo.errors).flat()[0];
      if (typeof primero === 'string') return primero;
    }
    if (typeof cuerpo.detail === 'string') return cuerpo.detail;
    if (typeof cuerpo.title === 'string') return cuerpo.title;
  }
  if (status === 401) return 'Tu sesión expiró. Inicia sesión de nuevo.';
  if (status === 403) return 'No tienes permiso para esta acción.';
  if (status === 404) return 'No se encontró lo que buscas.';
  if (status >= 500) return 'Error del servidor. Intenta de nuevo.';
  return 'No se pudo completar la solicitud.';
}

type Opciones = { metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; cuerpo?: unknown; auth?: boolean };

export async function api<T = unknown>(ruta: string, { metodo = 'GET', cuerpo, auth = true }: Opciones = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await leerToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      signal: control.signal,
    });
  } catch (e: any) {
    throw new ApiError(0, e?.name === 'AbortError'
      ? 'El servidor tardó demasiado en responder.'
      : 'No se pudo conectar con el servidor. Revisa tu red.');
  } finally {
    clearTimeout(reloj);
  }

  const texto = await res.text();
  let datos: any = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { /* cuerpo no JSON */ }

  if (!res.ok) {
    if (res.status === 401 && auth) {
      await expirarSesion();
    }
    throw new ApiError(res.status, mensajeDeError(res.status, datos));
  }
  return datos as T;
}