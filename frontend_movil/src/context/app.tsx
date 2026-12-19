import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { itemsDePrueba, type ItemCarrito } from '@/services/carrito';
import type { Rol, Usuario } from '@/types';
import { borrarToken, registrarAlExpirar } from '@/services/api';
import { login } from '@/services/auth';

type Estado = {
  listo: boolean;
  usuario: Usuario | null;
  modo: Rol;
  iniciarSesion: (roles: Rol[]) => void;
  
  cerrarSesion: () => void;
  cambiarModo: (modo: Rol) => void;
  items: ItemCarrito[];
  iniciarSesionApi: (run: string, clave: string) => Promise<Rol>;
  setItems: Dispatch<SetStateAction<ItemCarrito[]>>;
};

const Contexto = createContext<Estado | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<{ usuario: Usuario | null; modo: Rol }>({ usuario: null, modo: 'cliente' });
  const [listo, setListo] = useState(false);
  const [items, setItems] = useState(itemsDePrueba);

  useEffect(() => {
    AsyncStorage.getItem('sesion')
      .then((v) => v && setSesion(JSON.parse(v)))
      .catch(() => {})
      .finally(() => setListo(true));
  }, []);

  const guardar = (nueva: typeof sesion) => {
    setSesion(nueva);
    AsyncStorage.setItem('sesion', JSON.stringify(nueva)).catch(() => {});
  };

  const valor: Estado = {
    ...sesion,
    listo,
    items,
    setItems,
    iniciarSesion: (roles) => guardar({ usuario: { id: 1, nombre: 'Usuario Demo', roles }, modo: roles[0] }),
    iniciarSesionApi: async (run, clave) => {
      const u = await login(run, clave);
      guardar({ usuario: u, modo: u.roles[0] });
      return u.roles[0];
    },
    cerrarSesion: () => { borrarToken().catch(() => {}); guardar({ usuario: null, modo: 'cliente' }); },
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
