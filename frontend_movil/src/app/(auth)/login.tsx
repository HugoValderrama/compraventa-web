import { router } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { inicio, useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import type { Rol } from '@/types';

const opciones: [string, Rol[]][] = [
  ['Cliente', ['cliente']],
  ['Emprendedor', ['emprendedor']],
  ['Administrador', ['admin']],
  ['Cliente y emprendedor', ['cliente', 'emprendedor']],
];

const estiloInput = {
  borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, backgroundColor: '#fff',
} as const;

export default function Login() {
  const { iniciarSesion, iniciarSesionApi } = useApp();
  const [run, setRun] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const entrar = async () => {
    if (cargando) return;
    setError('');
    setCargando(true);
    try {
      const rol = await iniciarSesionApi(run.trim(), clave);
      router.replace(inicio[rol]);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo iniciar sesión.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: espacio.l, backgroundColor: colores.fondo }}>
      <Tarjeta>
        {USAR_API ? (
          <>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>Iniciar sesión</Text>
            <TextInput
              style={estiloInput} placeholder="RUN (ej. 12345678-9)" autoCapitalize="none"
              autoCorrect={false} value={run} onChangeText={setRun}
            />
            <TextInput
              style={estiloInput} placeholder="Contraseña" secureTextEntry autoCapitalize="none"
              value={clave} onChangeText={setClave} onSubmitEditing={entrar}
            />
            {error ? <Text style={{ color: '#b00020' }}>{error}</Text> : null}
            <Boton texto={cargando ? 'Entrando…' : 'Entrar'} onPress={entrar} />
          </>
        ) : (
          <>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>Entrar como (prueba)</Text>
            {opciones.map(([texto, roles]) => (
              <Boton key={texto} texto={texto} onPress={() => { iniciarSesion(roles); router.replace(inicio[roles[0]]); }} />
            ))}
          </>
        )}
      </Tarjeta>
    </View>
  );
}