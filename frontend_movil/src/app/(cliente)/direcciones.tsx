import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, HojaInferior, Tarjeta } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { USAR_API } from '@/services/api';
import {
  eliminarDireccion,
  obtenerDirecciones,
  type DireccionItem,
} from '@/services/direcciones';

export default function PantallaDirecciones() {
  const [direcciones, setDirecciones] = useState<DireccionItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [itemAEliminar, setItemAEliminar] = useState<DireccionItem | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const cargarDirecciones = useCallback(async () => {
    if (!USAR_API) return;
    setCargando(true);
    try {
      const lista = await obtenerDirecciones();
      setDirecciones(lista);
    } catch {
      // Mantiene la lista actual si hay error de red
    } finally {
      setCargando(false);
    }
  }, []);

  useFocusEffect(
      useCallback(() => {
        cargarDirecciones();
      }, [cargarDirecciones])
  );

  const ejecutarEliminacion = async () => {
    if (!itemAEliminar) return;
    setEliminando(true);
    try {
      if (USAR_API) {
        await eliminarDireccion(itemAEliminar.id);
      }
      setDirecciones((prev) => prev.filter((d) => d.id !== itemAEliminar.id));
      setItemAEliminar(null);
    } finally {
      setEliminando(false);
    }
  };

  return (
      <ScrollView
          style={{ flex: 1, backgroundColor: colores.fondo }}
          contentContainerStyle={estilos.contenedor}
          showsVerticalScrollIndicator={false}
      >
        {cargando && (
            <ActivityIndicator
                size="small"
                color={colores.blanco}
                style={{ marginVertical: espacio.s }}
            />
        )}

        {!cargando && direcciones.length === 0 && (
            <Tarjeta>
              <Text style={estilos.vacioTexto}>Aún no tienes direcciones registradas.</Text>
            </Tarjeta>
        )}

        {direcciones.map((item, indice) => {
          const tituloTarjeta = item.alias || `Dirección ${indice + 1}`;
          const lineaCalle = `${item.calle} ${item.numero}${
              item.departamento ? `, Depto ${item.departamento}` : ''
          }`;

          return (
              <Tarjeta key={item.id}>
                <View style={{ gap: 2 }}>
                  <Text style={estilos.tituloTarjeta}>{tituloTarjeta}</Text>
                  <Text style={estilos.detalle}>{lineaCalle}</Text>
                  <Text style={estilos.detalle}>
                    {item.comuna}, {item.region}
                  </Text>
                  <Text style={estilos.detalle}>Cód. postal {item.codigoPostal}</Text>
                </View>

                <View style={{ marginTop: espacio.s, gap: espacio.m }}>
                  <Boton
                      texto="Editar"
                      secundario
                      onPress={() => router.push(`/direccion-form?id=${item.id}` as Href)}
                  />

                  <Pressable
                      accessibilityRole="button"
                      onPress={() => setItemAEliminar(item)}
                      style={({ pressed }) => [estilos.botonEliminar, pressed && { opacity: 0.6 }]}
                  >
                    <Text style={estilos.textoEliminar}>Eliminar</Text>
                  </Pressable>
                </View>
              </Tarjeta>
          );
        })}

        <View style={{ marginTop: espacio.s }}>
          <Boton
              texto="+  Añadir dirección"
              onPress={() => router.push('/direccion-form' as Href)}
          />
        </View>

        <HojaInferior
            visible={Boolean(itemAEliminar)}
            onCerrar={() => !eliminando && setItemAEliminar(null)}
        >
          <View style={estilos.manilla} />
          <Text style={estilos.tituloModal}>¿Eliminar este elemento?</Text>
          <Text style={estilos.subtituloModal}>Esta acción no se puede deshacer.</Text>

          <View style={{ gap: espacio.m, marginTop: espacio.s }}>
            <Boton
                texto={eliminando ? 'Eliminando...' : 'Eliminar'}
                onPress={ejecutarEliminacion}
                deshabilitado={eliminando}
            />
            <Boton
                texto="Cancelar"
                secundario
                onPress={() => setItemAEliminar(null)}
                deshabilitado={eliminando}
            />
          </View>
        </HojaInferior>
      </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    padding: espacio.l,
    gap: espacio.m,
    paddingBottom: 32,
  },
  tituloTarjeta: {
    fontSize: 18,
    fontWeight: '700',
    color: colores.texto,
    marginBottom: 4,
  },
  detalle: {
    fontSize: 14,
    color: colores.textoSecundario,
    lineHeight: 20,
  },
  botonEliminar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  textoEliminar: {
    color: colores.primario,
    fontWeight: '700',
    fontSize: 15,
  },
  vacioTexto: {
    fontSize: 14,
    color: colores.textoSecundario,
    textAlign: 'center',
  },
  manilla: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colores.borde,
    alignSelf: 'center',
  },
  tituloModal: {
    fontSize: 20,
    fontWeight: '700',
    color: colores.texto,
  },
  subtituloModal: {
    fontSize: 14,
    color: colores.textoSecundario,
  },
});
