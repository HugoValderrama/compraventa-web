import {
  useCallback,
  useRef,
  useState,
} from 'react';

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
import { USAR_API } from '@/services/api';

import {
  obtenerPreguntasRecibidas,
  responderPregunta,
  validarRespuestaPregunta,
  formatoFechaPregunta,
  MAXIMO_RESPUESTA,
  type PreguntaComunidad,
  type PaginaComunidad,
} from '@/services/comunidad';

type Pestana = 'pendientes' | 'respondidas';

export default function PreguntasPendientes() {

  const router = useRouter();

  const [pestana, setPestana] =
    useState<Pestana>('pendientes');

  const [pagina, setPagina] =
    useState(1);

  const [datos, setDatos] =
    useState<PaginaComunidad<PreguntaComunidad> | null>(
      null
    );

  const [totalPendientes, setTotalPendientes] =
    useState<number | null>(null);

  const [seleccionada, setSeleccionada] =
    useState<number | string | null>(null);

  const [respuesta, setRespuesta] =
    useState('');

  const [cargando, setCargando] =
    useState(true);

  const [enviando, setEnviando] =
    useState(false);

  const [errorCarga, setErrorCarga] =
    useState('');

  const [errorRespuesta, setErrorRespuesta] =
    useState('');

  const [mensaje, setMensaje] =
    useState('');

  const [intento, setIntento] =
    useState(0);

  const ocupado = useRef(false);

  // Cargar preguntas

  useFocusEffect(
    useCallback(() => {

      let activo = true;

      setCargando(true);
      setErrorCarga('');

      async function cargar() {
        try {
          const resultado =
            await obtenerPreguntasRecibidas(
              pestana,
              pagina
            );

          if (!activo) return;

          // Si desapareció la última pregunta
          // de una página, regresar a la anterior.

          if (
            pagina > 1 &&
            pagina > resultado.totalPaginas
          ) {
            setPagina(
              Math.max(1, resultado.totalPaginas)
            );
            return;
          }

          setDatos(resultado);

          if (pestana === 'pendientes') {
            setTotalPendientes(resultado.total);
          } else {
            try {
              const pendientes =
                await obtenerPreguntasRecibidas(
                  'pendientes',
                  1
                );

              if (activo) {
                setTotalPendientes(
                  pendientes.total
                );
              }
            } catch {
              if (activo) {
                setTotalPendientes(null);
              }
            }
          }

        } catch (err) {

          if (activo) {
            setDatos(null);

            setErrorCarga(
              err instanceof Error
                ? err.message
                : 'No se pudieron cargar las preguntas.'
            );
          }

        } finally {

          if (activo) {
            setCargando(false);
          }
        }
      }

      cargar();

      return () => {
        activo = false;
      };

    }, [pestana, pagina, intento])
  );

  // Limpiar formulario

  const limpiarFormulario = () => {
    setSeleccionada(null);
    setRespuesta('');
    setErrorRespuesta('');
  };

  // Volver

  const volver = () => {

    if (ocupado.current) return;

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(emprendedor)/panel');
    }
  };

  // Cambiar pestaña

  const cambiarPestana = (nueva: Pestana) => {

    if (ocupado.current) return;

    if (nueva === pestana) return;

    setCargando(true);
    setPestana(nueva);
    setPagina(1);
    setMensaje('');

    limpiarFormulario();
  };

  // Abrir formulario

  const abrirRespuesta = (
    pregunta: PreguntaComunidad
  ) => {

    if (ocupado.current) return;

    setSeleccionada(pregunta.id);
    setRespuesta('');
    setErrorRespuesta('');
    setMensaje('');
  };

  // Cancelar

  const cancelar = () => {

    if (ocupado.current) return;

    limpiarFormulario();
  };

  // Publicar respuesta

  const publicarRespuesta = async () => {

    if (
      seleccionada === null ||
      ocupado.current
    ) {
      return;
    }

    let texto: string;

    try {

      texto = validarRespuestaPregunta(
        respuesta
      );

    } catch (err) {

      setErrorRespuesta(
        err instanceof Error
          ? err.message
          : 'La respuesta no es válida.'
      );

      return;
    }

    ocupado.current = true;

    setEnviando(true);
    setErrorRespuesta('');

    try {

      await responderPregunta(
        seleccionada,
        texto
      );

      limpiarFormulario();

      setMensaje(
        USAR_API
          ? 'Respuesta enviada correctamente.'
          : 'Respuesta guardada en modo demostración.'
      );

      setCargando(true);

      // Recargar preguntas y contador
      // después de enviar la respuesta.

      setIntento(n => n + 1);

    } catch (err) {

      setErrorRespuesta(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar la respuesta.'
      );

    } finally {

      ocupado.current = false;
      setEnviando(false);
    }
  };

  // Cambiar página

  const cambiarPagina = (nueva: number) => {

    if (
      ocupado.current ||
      cargando ||
      !datos ||
      nueva < 1 ||
      nueva > datos.totalPaginas
    ) {
      return;
    }

    limpiarFormulario();
    setCargando(true);
    setPagina(nueva);
  };

  return (

    <SafeAreaView style={e.contenedor}>

      {/* Encabezado */}

      <View style={e.encabezado}>

        <Pressable
          onPress={volver}
          disabled={enviando}
          accessibilityLabel="Volver"
          accessibilityRole="button"
          style={e.botonVolver}
        >
          <Ionicons
            name="arrow-back"
            size={25}
            color={colores.blanco}
          />
        </Pressable>

        <Text style={e.titulo}>
          Preguntas
        </Text>

      </View>

      <ScrollView
        contentContainerStyle={e.contenido}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        {/* Pestañas */}

        <View style={e.pestanas}>

          <Pressable
            disabled={enviando}
            onPress={() =>
              cambiarPestana('pendientes')
            }
            accessibilityRole="button"
            accessibilityState={{
              selected: pestana === 'pendientes',
            }}
            style={[
              e.pestana,
              pestana === 'pendientes' &&
                e.pestanaActiva,
            ]}
          >

            <Text
              style={[
                e.textoPestana,
                pestana === 'pendientes' &&
                  e.textoPestanaActiva,
              ]}
            >
              Pendientes
              {totalPendientes !== null
                ? ` (${totalPendientes})`
                : ''}
            </Text>

          </Pressable>

          <Pressable
            disabled={enviando}
            onPress={() =>
              cambiarPestana('respondidas')
            }
            accessibilityRole="button"
            accessibilityState={{
              selected: pestana === 'respondidas',
            }}
            style={[
              e.pestana,
              pestana === 'respondidas' &&
                e.pestanaActiva,
            ]}
          >

            <Text
              style={[
                e.textoPestana,
                pestana === 'respondidas' &&
                  e.textoPestanaActiva,
              ]}
            >
              Respondidas
            </Text>

          </Pressable>

        </View>

        {/* Cargando */}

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

        {/* Error de carga */}

        {!cargando && errorCarga !== '' && (

          <Tarjeta>

            <Text style={e.error}>
              {errorCarga}
            </Text>

            <Boton
              texto="Reintentar"
              onPress={() => {
                setCargando(true);
                setIntento(n => n + 1);
              }}
            />

          </Tarjeta>

        )}

        {/* Mensaje de éxito */}

        {!cargando &&
          !errorCarga &&
          mensaje !== '' && (

            <View style={e.mensajeExito}>

              <Ionicons
                name="checkmark-circle"
                size={24}
                color="#2E7D32"
              />

              <Text style={e.textoExito}>
                {mensaje}
              </Text>

              <Pressable
                onPress={() => setMensaje('')}
                accessibilityLabel="Cerrar mensaje"
              >
                <Ionicons
                  name="close"
                  size={20}
                  color="#2E7D32"
                />
              </Pressable>

            </View>

          )}

        {/* Listado de preguntas */}

        {!cargando &&
          !errorCarga &&
          datos?.items.map(pregunta => (

            <Tarjeta key={pregunta.id}>

              {/* Nombre de publicación */}

              <Text style={e.publicacion}>
                {pregunta.publicacionNombre}
              </Text>

              {/* Pregunta */}

              <Text style={e.pregunta}>
                {pregunta.texto}
              </Text>

              {/* Autor y fecha */}

              <Text style={e.autor}>
                {pregunta.autor}
                {' · '}
                {formatoFechaPregunta(
                  pregunta.fecha
                )}
              </Text>

              {/* Pregunta pendiente */}

              {!pregunta.respuesta && (

                <>

                  {seleccionada !== pregunta.id ? (

                    <Boton
                      texto="Responder"
                      secundario
                      deshabilitado={enviando}
                      onPress={() =>
                        abrirRespuesta(pregunta)
                      }
                    />

                  ) : (

                    <View style={e.formulario}>

                      <View style={e.separador} />

                      <Text style={e.tituloFormulario}>
                        Escribe tu respuesta
                      </Text>

                      <TextInput
                        multiline
                        editable={!enviando}
                        value={respuesta}
                        maxLength={MAXIMO_RESPUESTA}
                        onChangeText={texto => {
                          setRespuesta(texto);
                          setErrorRespuesta('');
                        }}
                        placeholder="Escribe aquí tu respuesta..."
                        placeholderTextColor={
                          colores.textoSecundario
                        }
                        style={e.inputRespuesta}
                        textAlignVertical="top"
                        accessibilityLabel="Respuesta"
                      />

                      <Text style={e.contador}>
                        {respuesta.length}/
                        {MAXIMO_RESPUESTA}
                      </Text>

                      {errorRespuesta !== '' && (

                        <Text style={e.error}>
                          {errorRespuesta}
                        </Text>

                      )}

                      <Boton
                        texto={
                          enviando
                            ? 'Enviando...'
                            : 'Enviar respuesta'
                        }
                        onPress={publicarRespuesta}
                        deshabilitado={enviando}
                      />

                      <Pressable
                        onPress={cancelar}
                        disabled={enviando}
                        style={e.botonCancelar}
                      >

                        <Text style={e.textoCancelar}>
                          Cancelar
                        </Text>

                      </Pressable>

                    </View>

                  )}

                </>

              )}

              {/* Pregunta respondida */}

              {pregunta.respuesta && (

                <View style={e.respuestaPublicada}>

                  <View style={e.filaRespuesta}>

                    <Ionicons
                      name="checkmark-circle"
                      size={19}
                      color="#2E7D32"
                    />

                    <Text style={e.tituloRespuesta}>
                      Tu respuesta
                    </Text>

                  </View>

                  <Text style={e.textoRespuesta}>
                    {pregunta.respuesta.texto}
                  </Text>

                  <Text style={e.autor}>
                    {formatoFechaPregunta(
                      pregunta.respuesta.fecha
                    )}
                  </Text>

                </View>

              )}

            </Tarjeta>

          ))}

        {/* Listado vacío */}

        {!cargando &&
          !errorCarga &&
          datos?.items.length === 0 && (

            <Tarjeta>

              <View style={e.vacio}>

                <Ionicons
                  name={
                    pestana === 'pendientes'
                      ? 'checkmark-circle-outline'
                      : 'chatbubble-ellipses-outline'
                  }
                  size={48}
                  color={colores.primario}
                />

                <Text style={e.tituloVacio}>
                  {pestana === 'pendientes'
                    ? 'Estás al día'
                    : 'Aún no hay respuestas'}
                </Text>

                <Text style={e.textoVacio}>
                  {pestana === 'pendientes'
                    ? 'No tienes preguntas pendientes por responder.'
                    : 'Aquí aparecerán las preguntas que hayas respondido.'}
                </Text>

              </View>

            </Tarjeta>

          )}

        {/* Paginación */}

        {!cargando &&
          !errorCarga &&
          datos &&
          datos.totalPaginas > 1 && (

            <Tarjeta>

              <View style={e.paginacion}>

                <Pressable
                  onPress={() =>
                    cambiarPagina(pagina - 1)
                  }
                  disabled={
                    pagina <= 1 || enviando
                  }
                  accessibilityLabel="Página anterior"
                  style={[
                    e.botonPagina,
                    pagina <= 1 &&
                      e.botonDeshabilitado,
                  ]}
                >

                  <Ionicons
                    name="chevron-back"
                    size={22}
                    color={colores.primario}
                  />

                </Pressable>

                <Text style={e.textoPagina}>
                  Página {pagina} de {datos.totalPaginas}
                </Text>

                <Pressable
                  onPress={() =>
                    cambiarPagina(pagina + 1)
                  }
                  disabled={
                    pagina >= datos.totalPaginas ||
                    enviando
                  }
                  accessibilityLabel="Página siguiente"
                  style={[
                    e.botonPagina,
                    pagina >= datos.totalPaginas &&
                      e.botonDeshabilitado,
                  ]}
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

// ==========================================
// ESTILOS
// ==========================================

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

  botonVolver: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  titulo: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: colores.blanco,
  },

  contenido: {
    padding: 16,
    paddingBottom: 30,
    gap: 12,
  },

  pestanas: {
    flexDirection: 'row',
    backgroundColor: '#E6F2FC',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },

  pestana: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },

  pestanaActiva: {
    backgroundColor: colores.primario,
  },

  textoPestana: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.primario,
    textAlign: 'center',
  },

  textoPestanaActiva: {
    color: colores.blanco,
  },

  publicacion: {
    fontSize: 13,
    fontWeight: '700',
    color: colores.primario,
  },

  pregunta: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    color: colores.texto,
  },

  autor: {
    fontSize: 12,
    color: colores.textoSecundario,
  },

  formulario: {
    gap: 10,
  },

  separador: {
    height: 1,
    backgroundColor: colores.borde,
  },

  tituloFormulario: {
    fontSize: 16,
    fontWeight: '700',
    color: colores.fondo,
  },

  inputRespuesta: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: colores.texto,
  },

  contador: {
    fontSize: 12,
    textAlign: 'right',
    color: colores.textoSecundario,
  },

  botonCancelar: {
    alignItems: 'center',
    paddingVertical: 8,
  },

  textoCancelar: {
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'underline',
    color: colores.textoSecundario,
  },

  respuestaPublicada: {
    backgroundColor: '#E8F5E9',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },

  filaRespuesta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  tituloRespuesta: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2E7D32',
  },

  textoRespuesta: {
    fontSize: 14,
    lineHeight: 20,
    color: colores.texto,
  },

  carga: {
    alignItems: 'center',
    paddingVertical: 35,
    gap: 12,
  },

  textoCarga: {
    fontSize: 14,
    color: colores.blanco,
  },

  error: {
    fontSize: 14,
    color: '#C62828',
  },

  mensajeExito: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },

  textoExito: {
    flex: 1,
    fontSize: 14,
    color: '#2E7D32',
  },

  vacio: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 10,
  },

  tituloVacio: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.texto,
    textAlign: 'center',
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
    gap: 8,
  },

  botonPagina: {
    width: 40,
    height: 40,
    borderWidth: 1,
    borderColor: colores.primario,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  botonDeshabilitado: {
    opacity: 0.35,
  },

  textoPagina: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.texto,
  },

});