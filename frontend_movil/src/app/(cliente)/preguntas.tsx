import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { colores } from '@/constants/tema';
import { Boton, Tarjeta } from '@/components/base';

import {
  obtenerMisPreguntas,
  formatoFechaComunidad,
  type EstadoPregunta,
  type PreguntaComunidad,
  type PaginaComunidad,
} from '@/services/comunidad';

const filtros: {
  valor: EstadoPregunta;
  etiqueta: string;
}[] = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'pendientes', etiqueta: 'Pendientes' },
  { valor: 'respondidas', etiqueta: 'Respondidas' },
];

export default function MisPreguntas() {
  const router = useRouter();

  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] =
    useState<EstadoPregunta>('todas');

  const [pagina, setPagina] = useState(1);

  const [datos, setDatos] =
    useState<PaginaComunidad<PreguntaComunidad> | null>(
      null
    );

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let activo = true;

      setCargando(true);
      setError('');
      setDatos(null);

      obtenerMisPreguntas(estado, pagina)
        .then(resultado => {
          if (activo) {
            setDatos(resultado);
          }
        })
        .catch(err => {
          if (activo) {
            setError(
              err instanceof Error
                ? err.message
                : 'No se pudieron cargar las preguntas.'
            );
          }
        })
        .finally(() => {
          if (activo) {
            setCargando(false);
          }
        });

      return () => {
        activo = false;
      };
    }, [estado, pagina, intento])
  );

  const normalizar = (texto: string) =>
    texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const termino = normalizar(busqueda);

  const preguntas = (datos?.items ?? []).filter(p => {
    return (
      normalizar(p.publicacionNombre).includes(termino) ||
      normalizar(p.texto).includes(termino) ||
      normalizar(p.respuesta?.texto ?? '').includes(termino)
    );
  });

  const cambiarFiltro = (nuevo: EstadoPregunta) => {
    setEstado(nuevo);
    setPagina(1);
  };

  const volver = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const abrirPublicacion = (pregunta: PreguntaComunidad) => {
    if (pregunta.tipo === 'producto') {
      router.push({
        pathname: '/producto/[id]',
        params: {
          id: String(pregunta.publicacionId),
        },
      });
    }
  };

  return (
    <SafeAreaView style={e.contenedor}>

      {/* Encabezado */}

      <View style={e.encabezado}>
        <Pressable
          onPress={volver}
          style={e.iconoEncabezado}
          accessibilityLabel="Volver"
        >
          <Ionicons
            name="arrow-back"
            size={25}
            color={colores.blanco}
          />
        </Pressable>

        <Text style={e.tituloEncabezado}>
          Mis preguntas
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={e.contenido}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {/* Buscador y filtros */}

        <Tarjeta>
          <Text style={e.titulo}>
            Mis preguntas
          </Text>

          <Text style={e.subtitulo}>
            Consulta las preguntas que has realizado
            y las respuestas de los vendedores.
          </Text>

          <View style={e.buscador}>
            <Ionicons
              name="search-outline"
              size={22}
              color={colores.textoSecundario}
            />

            <TextInput
              style={e.inputBusqueda}
              placeholder="Buscar preguntas..."
              placeholderTextColor={colores.textoSecundario}
              value={busqueda}
              onChangeText={setBusqueda}
              accessibilityLabel="Buscar preguntas"
            />

            {busqueda.length > 0 && (
              <Pressable
                onPress={() => setBusqueda('')}
                accessibilityLabel="Limpiar búsqueda"
              >
                <Ionicons
                  name="close-circle"
                  size={21}
                  color={colores.textoSecundario}
                />
              </Pressable>
            )}
          </View>

          <Text style={e.etiqueta}>
            Estado
          </Text>

          <View style={e.filtros}>
            {filtros.map(filtro => (
              <Pressable
                key={filtro.valor}
                onPress={() =>
                  cambiarFiltro(filtro.valor)
                }
                accessibilityRole="button"
                accessibilityState={{
                  selected: estado === filtro.valor,
                }}
                style={[
                  e.filtro,
                  estado === filtro.valor &&
                    e.filtroActivo,
                ]}
              >
                <Text
                  style={[
                    e.textoFiltro,
                    estado === filtro.valor &&
                      e.textoFiltroActivo,
                  ]}
                >
                  {filtro.etiqueta}
                </Text>
              </Pressable>
            ))}
          </View>
        </Tarjeta>

        {/* Estado de carga */}

        {cargando && (
          <View style={e.carga}>
            <ActivityIndicator
              size="large"
              color={colores.blanco}
            />

            <Text style={e.textoCarga}>
              Cargando preguntas...
            </Text>
          </View>
        )}

        {/* Error de conexión */}

        {!cargando && error !== '' && (
          <Tarjeta>
            <Text style={e.textoError}>
              {error}
            </Text>

            <Boton
              texto="Reintentar"
              onPress={() => setIntento(n => n + 1)}
            />
          </Tarjeta>
        )}

        {/* Cantidad de preguntas */}

        {!cargando && !error && datos && (
          <Text style={e.contador}>
            {datos.total}{' '}
            {datos.total === 1
              ? 'pregunta'
              : 'preguntas'}
          </Text>
        )}

        {/* Listado de preguntas */}

        {!cargando &&
          !error &&
          preguntas.map(pregunta => (
            <Tarjeta key={String(pregunta.id)}>

              {/* Publicación */}

              <Pressable
                style={e.filaProducto}
                onPress={() =>
                  abrirPublicacion(pregunta)
                }
                disabled={pregunta.tipo !== 'producto'}
              >
                <View style={e.iconoProducto}>
                  <Ionicons
                    name={
                      pregunta.tipo === 'producto'
                        ? 'cube-outline'
                        : 'briefcase-outline'
                    }
                    size={24}
                    color={colores.primario}
                  />
                </View>

                <View style={e.infoProducto}>
                  <Text style={e.tipoPublicacion}>
                    {pregunta.tipo === 'producto'
                      ? 'Producto'
                      : 'Servicio'}
                  </Text>

                  <Text style={e.nombreProducto}>
                    {pregunta.publicacionNombre}
                  </Text>
                </View>

                {pregunta.tipo === 'producto' && (
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colores.primario}
                  />
                )}
              </Pressable>

              <View style={e.divisor} />

              {/* Pregunta del cliente */}

              <View style={e.filaEtiqueta}>
                <Ionicons
                  name="chatbubble-outline"
                  size={19}
                  color={colores.primario}
                />

                <Text style={e.etiqueta}>
                  Tu pregunta
                </Text>
              </View>

              <Text style={e.textoPregunta}>
                {pregunta.texto}
              </Text>

              <Text style={e.fecha}>
                {formatoFechaComunidad(pregunta.fecha)}
              </Text>

              {/* Respuesta del emprendedor */}

              {pregunta.respuesta ? (
                <View style={e.respuesta}>
                  <View style={e.filaEtiqueta}>
                    <Ionicons
                      name="checkmark-circle"
                      size={19}
                      color="#2E7D32"
                    />

                    <Text style={e.tituloRespuesta}>
                      Respuesta del vendedor
                    </Text>
                  </View>

                  <Text style={e.textoRespuesta}>
                    {pregunta.respuesta.texto}
                  </Text>

                  <Text style={e.fecha}>
                    {formatoFechaComunidad(
                      pregunta.respuesta.fecha
                    )}
                  </Text>
                </View>
              ) : (
                <View style={e.pendiente}>
                  <Ionicons
                    name="time-outline"
                    size={21}
                    color="#B7791F"
                  />

                  <Text style={e.textoPendiente}>
                    Respuesta pendiente
                  </Text>
                </View>
              )}
            </Tarjeta>
          ))}

        {/* Listado vacío */}

        {!cargando &&
          !error &&
          preguntas.length === 0 && (
            <Tarjeta>
              <View style={e.vacio}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={55}
                  color={colores.textoSecundario}
                />

                <Text style={e.tituloVacio}>
                  No hay preguntas
                </Text>

                <Text style={e.textoVacio}>
                  {busqueda.trim()
                    ? 'No encontramos coincidencias en esta página.'
                    : 'No tienes preguntas en esta sección.'}
                </Text>
              </View>
            </Tarjeta>
          )}

        {/* Paginación */}

        {!cargando &&
          !error &&
          datos &&
          datos.totalPaginas > 1 && (
            <Tarjeta>
              <View style={e.paginacion}>
                <Pressable
                  disabled={pagina <= 1}
                  onPress={() => setPagina(p => p - 1)}
                  style={[
                    e.botonPagina,
                    pagina <= 1 && e.deshabilitado,
                  ]}
                  accessibilityLabel="Página anterior"
                >
                  <Ionicons
                    name="chevron-back"
                    size={22}
                    color={colores.primario}
                  />
                </Pressable>

                <Text style={e.textoPagina}>
                  {pagina} de {datos.totalPaginas}
                </Text>

                <Pressable
                  disabled={pagina >= datos.totalPaginas}
                  onPress={() => setPagina(p => p + 1)}
                  style={[
                    e.botonPagina,
                    pagina >= datos.totalPaginas &&
                      e.deshabilitado,
                  ]}
                  accessibilityLabel="Página siguiente"
                >
                  <Ionicons
                    name="chevron-forward"
                    size={22}
                    color={colores.primario}
                  />
                </Pressable>
              </View>
            </Tarjeta>
          )}
      </ScrollView>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.fondo,
  },

  encabezado: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },

  iconoEncabezado: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tituloEncabezado: {
    flex: 1,
    color: colores.blanco,
    fontSize: 20,
    fontWeight: '700',
  },

  contenido: {
    padding: 14,
    paddingBottom: 30,
    gap: 16,
  },

  titulo: {
    fontSize: 23,
    fontWeight: '700',
    color: colores.texto,
  },

  subtitulo: {
    fontSize: 14,
    color: colores.textoSecundario,
    lineHeight: 20,
  },

  buscador: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
  },

  inputBusqueda: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    color: colores.texto,
    paddingVertical: 10,
  },

  etiqueta: {
    fontSize: 14,
    fontWeight: '700',
    color: colores.texto,
  },

  filtros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  filtro: {
    flexGrow: 1,
    minHeight: 38,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },

  filtroActivo: {
    backgroundColor: colores.primario,
    borderColor: colores.primario,
  },

  textoFiltro: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.textoSecundario,
  },

  textoFiltroActivo: {
    color: colores.blanco,
  },

  contador: {
    color: colores.blanco,
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 4,
  },

  filaProducto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  iconoProducto: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#EAF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  infoProducto: {
    flex: 1,
  },

  tipoPublicacion: {
    color: colores.textoSecundario,
    fontSize: 12,
  },

  nombreProducto: {
    color: colores.primario,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 3,
  },

  divisor: {
    height: 1,
    backgroundColor: colores.borde,
  },

  filaEtiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  textoPregunta: {
    fontSize: 15,
    color: colores.texto,
    lineHeight: 22,
  },

  fecha: {
    fontSize: 12,
    color: colores.textoSecundario,
  },

  respuesta: {
    backgroundColor: '#F1F8F2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    padding: 12,
    gap: 8,
  },

  tituloRespuesta: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#2E7D32',
  },

  textoRespuesta: {
    color: colores.texto,
    fontSize: 14,
    lineHeight: 21,
  },

  pendiente: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },

  textoPendiente: {
    flex: 1,
    color: '#B7791F',
    fontSize: 14,
    fontWeight: '600',
  },

  carga: {
    paddingVertical: 35,
    alignItems: 'center',
    gap: 12,
  },

  textoCarga: {
    color: colores.blanco,
    fontSize: 14,
  },

  textoError: {
    color: '#C62828',
    fontSize: 14,
  },

  vacio: {
    alignItems: 'center',
    paddingVertical: 25,
    gap: 12,
  },

  tituloVacio: {
    fontSize: 18,
    fontWeight: '700',
    color: colores.texto,
  },

  textoVacio: {
    fontSize: 14,
    color: colores.textoSecundario,
    textAlign: 'center',
  },

  paginacion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  botonPagina: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colores.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },

  textoPagina: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.texto,
  },

  deshabilitado: {
    opacity: 0.4,
  },
});