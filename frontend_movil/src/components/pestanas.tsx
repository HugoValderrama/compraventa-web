import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, Tabs, type Href, useSegments } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { colores } from '@/constants/tema';
import { inicio, useApp } from '@/context/app';
import type { Rol } from '@/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Icono = ComponentProps<typeof Ionicons>['name'];
type Props = {
    rol: Rol;
    visibles: [string, string, Icono, string?][];
    ocultas: [string, string][];
    botones?: [string, Icono, Href][];
};

export function Pestanas({ rol, visibles, ocultas, botones = [] }: Props) {
  const { listo, usuario, modo, invitado } = useApp();
  const segmentos = useSegments() as string[];
  const { bottom } = useSafeAreaInsets();
  if (!listo) return null;

  const aqui = segmentos[0] === `(${rol})`;
  const pantalla = segmentos[1];
  const publica = rol === 'cliente' && (!pantalla || pantalla === 'catalogo');
  const compartida = rol === 'cliente' && modo === 'emprendedor' &&
    ['deseos', 'notificaciones', 'compras', 'direcciones', 'direccion-form', 'cambiar-contrasena', 'telefonos', 'correos'].includes(pantalla);

  if (aqui && !usuario && !(invitado && publica)) return <Redirect href="/login" />;
  if (aqui && usuario && modo !== rol && !compartida) return <Redirect href={inicio[modo]} />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colores.fondo },
        headerTintColor: colores.blanco,
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        tabBarActiveTintColor: colores.primario,
        tabBarInactiveTintColor: colores.textoSecundario,
        tabBarStyle: { backgroundColor: colores.blanco, height: 64 + bottom, paddingTop: 6, paddingBottom: 8 + bottom },
        tabBarLabelStyle: { fontSize: 11, lineHeight: 14 },
        headerRight: () => (
          <View style={{ flexDirection: 'row', paddingRight: 8 }}>
            {botones.map(([etiqueta, icono, ruta]) => (
              <Pressable key={etiqueta} accessibilityRole="button" accessibilityLabel={etiqueta} onPress={() => router.navigate(ruta)}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={icono} size={22} color={colores.blanco} />
              </Pressable>
            ))}
          </View>
        ),
      }}>
        {visibles.map(([name, title, icono, headerTitle]) => (
            <Tabs.Screen
                key={name}
                name={name}
                options={{
                    title,
                    headerTitle: headerTitle ?? title,
                    tabBarIcon: ({ focused }) => (
                        <Ionicons
                            name={icono}
                            size={22}
                            color={focused ? colores.primario : colores.textoSecundario}
                        />
                    ),
                }}
            />
        ))}
      {ocultas.map(([name, title]) => (
        <Tabs.Screen key={name} name={name} options={{ title, href: null }} />
      ))}
    </Tabs>
  );
}