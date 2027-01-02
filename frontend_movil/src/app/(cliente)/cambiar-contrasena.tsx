import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Btn, C, Campo, Pantalla, Tarj } from '@/components/lg';
import { useApp } from '@/context/app';
import { api, USAR_API } from '@/services/api';

const VACIO = { actual: '', nueva: '', confirmacion: '' };

function revisar(f: typeof VACIO) {
  if (!f.actual) return 'Ingresa tu contraseña actual.';
  if (f.nueva.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (!/[a-zA-Z]/.test(f.nueva) || !/[0-9]/.test(f.nueva)) return 'Usa al menos una letra y un número.';
  if (f.nueva === f.actual) return 'La nueva contraseña debe ser distinta de la actual.';
  if (f.nueva !== f.confirmacion) return 'Las contraseñas no coinciden.';
  return '';
}

export default function CambiarContrasena() {
  const { cerrarSesion } = useApp();
  const [f, setF] = useState(VACIO);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  // No dejar contraseñas escritas al salir de la pantalla.
  useFocusEffect(useCallback(() => () => { setF(VACIO); setError(''); }, []));

  const cambiar = (campo: keyof typeof VACIO) => (v: string) => {
    setF((x) => ({ ...x, [campo]: v }));
    setError('');
  };

  const guardar = async () => {
    if (enviando) return;
    const falla = USAR_API ? revisar(f) : 'No disponible en modo demo.';
    if (falla) return setError(falla);
    setEnviando(true);
    try {
      await api('/api/perfil/password', { metodo: 'PUT', cuerpo: f });
      setF(VACIO);
      cerrarSesion();
      router.replace({ pathname: '/login', params: { motivo: 'clave' } });
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo cambiar la contraseña.');
    } finally {
      setEnviando(false);
    }
  };

  const clave = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false } as const;

  return (
    <Pantalla>
      <Tarj gap={12}>
        <Campo label="Contraseña actual" value={f.actual} onChangeText={cambiar('actual')} {...clave} />
        <Campo label="Nueva contraseña" value={f.nueva} onChangeText={cambiar('nueva')} {...clave} />
        <Campo label="Confirmar nueva contraseña" value={f.confirmacion} onChangeText={cambiar('confirmacion')} {...clave} />
        {error ? <Text style={{ color: C.rojo }}>{error}</Text> : null}
        <Btn t={enviando ? 'Guardando…' : 'Cambiar contraseña'} on={guardar} />
      </Tarj>
    </Pantalla>
  );
}
