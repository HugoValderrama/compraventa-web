import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { inicio, useApp } from '@/context/app';
import type { Rol } from '@/types';

const opciones: [string, Rol[]][] = [
  ['Cliente', ['cliente']],
  ['Emprendedor', ['emprendedor']],
  ['Administrador', ['admin']],
  ['Cliente y emprendedor', ['cliente', 'emprendedor']],
];

export default function Login() {
  const { iniciarSesion } = useApp();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: espacio.l, backgroundColor: colores.fondo }}>
      <Tarjeta>
        <Text style={{ fontSize: 18, fontWeight: '700' }}>Entrar como (prueba)</Text>
        {opciones.map(([texto, roles]) => (
          <Boton key={texto} texto={texto} onPress={() => { iniciarSesion(roles); router.replace(inicio[roles[0]]); }} />
        ))}
      </Tarjeta>
    </View>
  );
}
