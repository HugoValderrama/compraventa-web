import { router } from 'expo-router';
import { View } from 'react-native';
import { Boton } from '@/components/base';
import { PantallaProvisional } from '@/components/pantalla-provisional';
import { colores, espacio } from '@/constants/tema';
import { inicio, useApp } from '@/context/app';

export default function Perfil() {
  const { usuario, modo, cambiarModo, cerrarSesion, listo } = useApp();

  if (!listo) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo }} />
    );
  }

  // Modo visitante
  if (!usuario) {
    return (
      <View style={{ flex: 1, backgroundColor: colores.fondo }}>
        <PantallaProvisional
          titulo="Mi perfil"
          enlaces={[]}
        />

        <View style={{ padding: espacio.l, gap: espacio.m }}>
          <Boton
            texto="Iniciar sesión"
            onPress={() => router.push('/login')}
          />

          <Boton
            texto="Crear cuenta"
            secundario
            onPress={() => router.push('/registro')}
          />
        </View>
      </View>
    );
  }

  // Modo usuario autenticado
  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <PantallaProvisional
        titulo="Mi perfil"
        enlaces={[
          ['Mis compras', '/compras'],
          ['Mis direcciones', '/direcciones'],
          ['Mis cotizaciones', '/cotizaciones'],
          ['Mis preguntas', '/preguntas'],
          ['Mis reseñas', '/resenas'],
        ]}
      />

      <View style={{ padding: espacio.l, gap: espacio.m }}>
        {usuario.roles
          .filter((r) => r !== modo)
          .map((r) => (
            <Boton
              key={r}
              texto={`Cambiar a modo ${r}`}
              onPress={() => {
                cambiarModo(r);
                router.replace(inicio[r]);
              }}
            />
          ))}

        <Boton
          texto="Cerrar sesión"
          secundario
          onPress={() => {
            cerrarSesion();
            router.replace('/');
          }}
        />
      </View>
    </View>
  );
}