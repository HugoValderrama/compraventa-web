import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { itemsDePrueba, listarCarrito, type ItemCarrito } from '@/services/carrito';
import type { Rol, Usuario } from '@/types';
import { borrarToken, leerToken, registrarAlExpirar, USAR_API } from '@/services/api';
import { login } from '@/services/auth';

type Estado = {
  invitado: boolean;
  explorar: () => void;
  listo: boolean;
  usuario: Usuario | null;
  modo: Rol;
  iniciarSesion: (roles: Rol[]) => void;
  
  cerrarSesion: () => void;
  cambiarModo: (modo: Rol) => void;
  items: ItemCarrito[];
  recargarCarrito: () => Promise<void>;
  iniciarSesionApi: (run: string, clave: string) => Promise<Rol>;
  setItems: Dispatch<SetStateAction<ItemCarrito[]>>;
};

const Contexto = createContext<Estado | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<{ usuario: Usuario | null; modo: Rol }>({ usuario: null, modo: 'cliente' });
  const [listo, setListo] = useState(false);
  const [items, setItems] = useState<ItemCarrito[]>(USAR_API ? [] : itemsDePrueba);
  const [invitado, setInvitado] = useState(false);
  const recargarCarrito = useCallback(async () => {
    if (USAR_API) setItems(await listarCarrito());
  }, []);

  useEffect(() => {
    (async () => {
      const guardada = await AsyncStorage.getItem('sesion');
      if (!guardada) return;
      // Con API, una sesión sin token (como la del modo demo) no sirve.
      if (USAR_API && !(await leerToken())) {
        await AsyncStorage.removeItem('sesion');
        return;
      }
      setSesion(JSON.parse(guardada));
    })()
      .catch(() => {})
      .finally(() => setListo(true));
  }, []);

  const guardar = (nueva: typeof sesion) => {
    setSesion(nueva);
    AsyncStorage.setItem('sesion', JSON.stringify(nueva)).catch(() => {});
  };

  // Ante un 401 (sesión vencida) se cierra la sesión.
  useEffect(() => {
    registrarAlExpirar(() => {
      setInvitado(false);
      setItems([]);
      guardar({ usuario: null, modo: 'cliente' });
    });
  }, []);

  const valor: Estado = {
    ...sesion,
    listo,
    invitado,
    explorar: () => setInvitado(true),
    items,
    setItems,
    recargarCarrito,
    iniciarSesion: (roles) => guardar({ usuario: { id: 1, nombre: 'Usuario Demo', roles }, modo: roles[0] }),
    iniciarSesionApi: async (run, clave) => {
      const u = await login(run, clave);
      guardar({ usuario: u, modo: u.roles[0] });
      return u.roles[0];
    },
    cerrarSesion: () => { setInvitado(false); if (USAR_API) setItems([]); borrarToken().catch(() => {}); guardar({ usuario: null, modo: 'cliente' }); },
    cambiarModo: (modo) => guardar({ ...sesion, modo }),
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApp() {
  const c = useContext(Contexto);
  if (!c) throw new Error('Falta AppProvider');
  return c;
}

export const inicio = { cliente: '/', emprendedor: '/(emprendedor)/panel', admin: '/(admin)/panel' } as const;
