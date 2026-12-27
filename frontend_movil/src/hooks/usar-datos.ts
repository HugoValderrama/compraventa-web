import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { api } from '@/services/api';

// Carga una ruta de la API y la refresca cada vez que la pantalla vuelve a verse.
export function usarDatos<T>(ruta: string, auth = false) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useFocusEffect(useCallback(() => {
    let vigente = true;
    setError('');
    api<T>(ruta, { auth })
      .then((d) => vigente && setDatos(d))
      .catch((e) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [ruta, auth, version]));
  return { datos, error, recargar: () => setVersion((v) => v + 1) };
}
