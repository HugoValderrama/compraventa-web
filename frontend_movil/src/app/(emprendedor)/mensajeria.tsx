import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import {
  formatearFechaMensaje,
  obtenerConversaciones,
  type Conversacion,
} from '@/services/mensajeria';

export default function PantallaMensajeria() {
  const { usuario, listo } = useApp();
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([]);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    if (!usuario || !USAR_API) return;
    setCargando(true);
    try {
      const lista = await obtenerConversaciones();
      setConversaciones(lista);
    } catch {
      // Mantiene el estado actual si falla la red
    } finally {
      setCargando(false);
    }
  }, [usuario]);

  useFocusEffect(
      useCallback(() => {
        cargar();
      }, [cargar])
  );

  if (!listo) {
    return <View style={{ flex: 1, backgroundColor: colores.fondo }} />;
  }

  // Modo visitante
  if (!usuario) {
    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: colores.fondo }}
            contentContainerStyle={estilos.contenedor}
        >
          <Tarjeta>
            <Text style={estilos.tituloVacio}>Inicia sesión para ver tus mensajes</Text>
            <Text style={estilos.subtituloVacio}>
              Aquí aparecerán tus conversaciones con vendedores sobre tus pedidos.
            </Text>
            <View style={{ marginTop: espacio.s }}>
              <Boton texto="Iniciar sesión" onPress={() => router.push('/login')} />
            </View>
          </Tarjeta>
        </ScrollView>
    );
  }

  return (
      <ScrollView
          style={{ flex: 1, backgroundColor: colores.fondo }}
          contentContainerStyle={estilos.contenedor}
          showsVerticalScrollIndicator={false}
      >
        {cargando && conversaciones.length === 0 && (
            <ActivityIndicator
                size="small"
                color={colores.blanco}
                style={{ marginVertical: espacio.m }}
            />
        )}

        {!cargando && conversaciones.length === 0 ? (
            <Tarjeta>
              <Text style={estilos.tituloVacio}>Aún no tienes mensajes</Text>
              <Text style={estilos.subtituloVacio}>
                Cuando realices una compra, podrás chatear aquí con el emprendedor.
              </Text>
            </Tarjeta>
        ) : (
            conversaciones.length > 0 && (
                <Tarjeta>
                  {conversaciones.map((conv) => {
                    const ultimo = conv.mensajes[conv.mensajes.length - 1];
                    const noLeidos = conv.mensajes.filter(
                        (m) => m.autor === 'contacto' && !m.leido
                    ).length;

                    const fechaTexto = ultimo ? formatearFechaMensaje(ultimo.fecha) : '';
                    const textoNuevos =
                        noLeidos > 0
                            ? `${fechaTexto ? ' · ' : ''}${noLeidos} ${noLeidos === 1 ? 'nuevo' : 'nuevos'}`
                            : '';

                    return (
                        <Pressable
                            key={conv.id}
                            accessibilityRole="button"
                            onPress={() => router.push(`/chat/${conv.ventaId}` as Href)}
                            style={({ pressed }) => [estilos.itemChat, pressed && { opacity: 0.65 }]}
                        >
                          <Text style={estilos.nombreContacto} numberOfLines={1}>
                            {conv.contacto.nombre}
                          </Text>

                          <Text style={estilos.previewMensaje} numberOfLines={1}>
                            {ultimo ? ultimo.texto : 'Sin mensajes aún'}
                          </Text>

                          {(fechaTexto !== '' || textoNuevos !== '') && (
                              <Text style={estilos.metaAzul}>
                                {fechaTexto}
                                {textoNuevos}
                              </Text>
                          )}
                        </Pressable>
                    );
                  })}
                </Tarjeta>
            )
        )}
      </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    padding: espacio.l,
    paddingBottom: 32,
  },
  itemChat: {
    paddingVertical: 6,
    gap: 3,
  },
  nombreContacto: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.texto,
  },
  previewMensaje: {
    fontSize: 14,
    color: colores.textoSecundario,
  },
  metaAzul: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.primario,
    marginTop: 1,
  },
  tituloVacio: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.texto,
  },
  subtituloVacio: {
    fontSize: 14,
    color: colores.textoSecundario,
    lineHeight: 20,
  },
});
