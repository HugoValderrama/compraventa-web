import { useCallback, useRef, useState } from 'react';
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
  cargarResenas,
  enviarResena,
  formatearFechaResena,
  MAXIMO_COMENTARIO,
  ETIQUETAS_ESTRELLAS,
  type ResenaCliente,
  type PendienteCalificar,
} from '@/services/comunidad';

type Pestana = 'resenas' | 'pendientes';

// Componente de estrellas

function Estrellas({
  valor,
  onCambio,
  deshabilitado = false,
}: {
  valor: number;
  onCambio?: (valor: number) => void;
  deshabilitado?: boolean;
}) {
  return (
    <View style={e.estrellas}>
      {[1, 2, 3, 4, 5].map(numero => {
        const estrella = (
          <Ionicons
            name={
              numero <= valor
                ? 'star'
                : 'star-outline'
            }
            size={onCambio ? 34 : 23}
            color={colores.primario}
          />
        );

        return onCambio ? (
          <Pressable
            key={numero}
            onPress={() => onCambio(numero)}
            disabled={deshabilitado}
            accessibilityRole="button"
            accessibilityLabel={`${numero} estrellas`}
            accessibilityState={{
              selected: numero === valor,
              disabled: deshabilitado,
            }}
            style={e.botonEstrella}
          >
            {estrella}
          </Pressable>
        ) : (
          <View key={numero}>
            {estrella}
          </View>
        );
      })}
    </View>
  );
}

// Pantalla principal

export default function MisResenas() {
  const router = useRouter();

  const [pestana, setPestana] =
    useState<Pestana>('resenas');

  const [resenas, setResenas] =
    useState<ResenaCliente[]>([]);

  const [pendientes, setPendientes] =
    useState<PendienteCalificar[]>([]);

  const [seleccionada, setSeleccionada] =
    useState<PendienteCalificar | null>(null);

  const [calificacion, setCalificacion] =
    useState(0);

  const [comentario, setComentario] =
    useState('');

  const [cargando, setCargando] =
    useState(true);

  const [enviando, setEnviando] =
    useState(false);

  const [errorCarga, setErrorCarga] =
    useState('');

  const [error, setError] =
    useState('');

  const [mensaje, setMensaje] =
    useState('');

  const [intento, setIntento] =
    useState(0);

  const ocupado = useRef(false);

  // Cargar reseñas y pendientes

  useFocusEffect(
    useCallback(() => {
      let activo = true;

      setCargando(true);
      setErrorCarga('');

      cargarResenas()
        .then(datos => {
          if (!activo) return;

          setResenas(datos.resenas);
          setPendientes(datos.pendientes);

          setSeleccionada(actual =>
            actual
              ? datos.pendientes.find(
                  p => p.id === actual.id
                ) ?? null
              : null
          );
        })
        .catch(err => {
          if (activo) {
            setErrorCarga(
              err instanceof Error
                ? err.message
                : 'No se pudieron cargar tus reseñas.'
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
    }, [intento])
  );

  // Navegación

  const volver = () => {
    if (enviando) return;

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  // Limpiar formulario

  const limpiarFormulario = () => {
    setCalificacion(0);
    setComentario('');
    setError('');
  };

  // Cambiar pestaña

  const cambiarPestana = (nueva: Pestana) => {
    if (enviando) return;

    setPestana(nueva);
    setSeleccionada(null);
    limpiarFormulario();
    setMensaje('');
  };

  // Seleccionar producto pendiente

  const elegirPendiente = (
    pendiente: PendienteCalificar
  ) => {
    if (enviando) return;

    setSeleccionada(pendiente);
    limpiarFormulario();
    setMensaje('');
  };

  // Cancelar calificación

  const cancelar = () => {
    if (enviando) return;

    setSeleccionada(null);
    limpiarFormulario();
  };

  // Publicar reseña

  const publicar = async () => {
    if (!seleccionada || ocupado.current) {
      return;
    }

    if (
      !Number.isInteger(calificacion) ||
      calificacion < 1 ||
      calificacion > 5
    ) {
      setError(
        'Selecciona una calificación de 1 a 5 estrellas.'
      );
      return;
    }

    if (comentario.length > MAXIMO_COMENTARIO) {
      setError(
        `El comentario puede tener hasta ${MAXIMO_COMENTARIO} caracteres.`
      );
      return;
    }

    ocupado.current = true;
    setEnviando(true);
    setError('');

    try {
      const nueva = await enviarResena(
  seleccionada,
  {
    calificacion,
    comentario,
  }
);

      setResenas(previas => [
        nueva,
        ...previas,
      ]);

      setPendientes(previos =>
        previos.filter(
          p => p.id !== seleccionada.id
        )
      );

      setSeleccionada(null);
      limpiarFormulario();
      setPestana('resenas');

      setMensaje(
        USAR_API
          ? `¡Gracias! Tu reseña de "${nueva.titulo}" fue publicada.`
          : `¡Gracias! Tu reseña de "${nueva.titulo}" fue publicada en el modo demostración.`
      );
      if (USAR_API) setIntento(n => n + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo publicar la reseña.'
      );
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  };

  return (
    <SafeAreaView style={e.contenedor}>

      {/* Encabezado */}

      <View style={e.encabezado}>
        <Pressable
          onPress={volver}
          disabled={enviando}
          style={e.botonVolver}
          accessibilityLabel="Volver"
        >
          <Ionicons
            name="arrow-back"
            size={25}
            color={colores.blanco}
          />
        </Pressable>

        <Text style={e.tituloEncabezado}>
          Mis reseñas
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
              cambiarPestana('resenas')
            }
            accessibilityRole="button"
            accessibilityState={{
              selected: pestana === 'resenas',
            }}
            style={[
              e.pestana,
              pestana === 'resenas' &&
                e.pestanaActiva,
            ]}
          >
            <Text
              style={[
                e.textoPestana,
                pestana === 'resenas' &&
                  e.textoPestanaActiva,
              ]}
            >
              Mis reseñas
            </Text>
          </Pressable>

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
              Pendientes por calificar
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
              Cargando reseñas...
            </Text>
          </View>
        )}

        {/* Error de carga */}

        {!cargando && errorCarga !== '' && (
          <Tarjeta>
            <Text style={e.textoError}>
              {errorCarga}
            </Text>

            <Boton
              texto="Reintentar"
              onPress={() =>
                setIntento(n => n + 1)
              }
            />
          </Tarjeta>
        )}

        {/* Confirmación de publicación */}

        {!cargando && !errorCarga && mensaje !== '' && (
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

        {/* MIS RESEÑAS */}

        {!cargando &&
          !errorCarga &&
          pestana === 'resenas' && (
            <>
              {resenas.map(resena => (
                <Tarjeta key={resena.id}>
                  <Text style={e.nombreProducto}>
                    {resena.titulo}
                  </Text>

                  <Estrellas
                    valor={resena.calificacion}
                  />

                  {resena.comentario !== '' && (
                    <Text style={e.comentarioResena}>
                      {resena.comentario}
                    </Text>
                  )}

                  <Text style={e.fecha}>
                    {formatearFechaResena(
                      resena.fecha
                    )}
                  </Text>
                </Tarjeta>
              ))}

              {resenas.length === 0 && (
                <Tarjeta>
                  <View style={e.vacio}>
                    <Ionicons
                      name="star-outline"
                      size={48}
                      color={colores.textoSecundario}
                    />

                    <Text style={e.tituloVacio}>
                      Aún no tienes reseñas
                    </Text>

                    <Text style={e.textoVacio}>
                      Aquí aparecerán las reseñas
                      que publiques.
                    </Text>
                  </View>
                </Tarjeta>
              )}
            </>
          )}

        {/* PENDIENTES POR CALIFICAR */}

        {!cargando &&
          !errorCarga &&
          pestana === 'pendientes' && (
            <>
              {pendientes.map(pendiente => (
                <Tarjeta key={pendiente.id}>
                  <View style={e.filaPendiente}>
                    <View style={e.infoPendiente}>
                      <Text style={e.nombreProducto}>
                        {pendiente.nombre}
                      </Text>

                      <Text style={e.fecha}>
                        Aún sin calificar
                      </Text>
                    </View>

                    <Pressable
                      disabled={enviando}
                      onPress={() =>
                        elegirPendiente(pendiente)
                      }
                      accessibilityRole="button"
                      style={[
                        e.botonCalificar,
                        seleccionada?.id ===
                          pendiente.id &&
                          e.botonCalificando,
                      ]}
                    >
                      <Text
                        style={[
                          e.textoCalificar,
                          seleccionada?.id ===
                            pendiente.id &&
                            e.textoCalificando,
                        ]}
                      >
                        {seleccionada?.id ===
                        pendiente.id
                          ? 'Calificando'
                          : 'Calificar'}
                      </Text>
                    </Pressable>
                  </View>
                </Tarjeta>
              ))}

              {pendientes.length === 0 && (
                <Tarjeta>
                  <View style={e.vacio}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={48}
                      color={colores.primario}
                    />

                    <Text style={e.tituloVacio}>
                      Estás al día
                    </Text>

                    <Text style={e.textoVacio}>
                      No tienes compras pendientes
                      por calificar.
                    </Text>
                  </View>
                </Tarjeta>
              )}

              {/* Formulario de calificación */}

              {seleccionada && (
                <Tarjeta>
                  <Text style={e.tituloFormulario}>
                    {seleccionada.tipo === 'servicio' ? 'Calificar servicio' : 'Calificar producto'}
                  </Text>

                  <Text style={e.nombreProducto}>
                    {seleccionada.nombre}
                  </Text>

                  <View style={e.selectorEstrellas}>
                    <Estrellas
                      valor={calificacion}
                      deshabilitado={enviando}
                      onCambio={valor => {
                        setCalificacion(valor);
                        setError('');
                      }}
                    />

                    <Text style={e.etiquetaEstrellas}>
                      {calificacion > 0
                        ? ETIQUETAS_ESTRELLAS[
                            calificacion - 1
                          ]
                        : 'Selecciona una calificación'}
                    </Text>
                  </View>

                  <TextInput
                    multiline
                    editable={!enviando}
                    maxLength={MAXIMO_COMENTARIO}
                    value={comentario}
                    onChangeText={texto => {
                      setComentario(texto);
                      setError('');
                    }}
                    placeholder="Escribe tu comentario..."
                    placeholderTextColor={
                      colores.textoSecundario
                    }
                    style={e.inputComentario}
                    textAlignVertical="top"
                    accessibilityLabel="Comentario"
                  />

                  <Text style={e.contador}>
                    {comentario.length}/
                    {MAXIMO_COMENTARIO}
                  </Text>

                  {error !== '' && (
                    <Text style={e.textoError}>
                      {error}
                    </Text>
                  )}

                  <Boton
                    texto={
                      enviando
                        ? 'Enviando...'
                        : 'Enviar reseña'
                    }
                    onPress={publicar}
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
                </Tarjeta>
              )}
            </>
          )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Estilos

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

  tituloEncabezado: {
    flex: 1,
    color: colores.blanco,
    fontSize: 20,
    fontWeight: '700',
  },

  contenido: {
    padding: 16,
    paddingBottom: 30,
    gap: 12,
  },

  pestanas: {
    flexDirection: 'row',
    backgroundColor: '#EAF4FF',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },

  pestana: {
    flex: 1,
    minHeight: 42,
    paddingHorizontal: 5,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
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

  nombreProducto: {
    fontSize: 16,
    fontWeight: '700',
    color: colores.texto,
  },

  estrellas: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },

  botonEstrella: {
    minWidth: 40,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  comentarioResena: {
    fontSize: 14,
    lineHeight: 21,
    color: colores.texto,
  },

  fecha: {
    fontSize: 12,
    color: colores.textoSecundario,
  },

  filaPendiente: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  infoPendiente: {
    flex: 1,
    gap: 6,
  },

  botonCalificar: {
    borderWidth: 1,
    borderColor: colores.primario,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  botonCalificando: {
    backgroundColor: colores.primario,
  },

  textoCalificar: {
    color: colores.primario,
    fontSize: 13,
    fontWeight: '700',
  },

  textoCalificando: {
    color: colores.blanco,
  },

  tituloFormulario: {
    fontSize: 20,
    fontWeight: '800',
    color: colores.fondo,
  },

  selectorEstrellas: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 10,
  },

  etiquetaEstrellas: {
    fontSize: 13,
    color: colores.textoSecundario,
    textAlign: 'center',
  },

  inputComentario: {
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
    color: colores.textoSecundario,
    textAlign: 'right',
  },

  botonCancelar: {
    alignItems: 'center',
    paddingVertical: 8,
  },

  textoCancelar: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.textoSecundario,
    textDecorationLine: 'underline',
  },

  carga: {
    alignItems: 'center',
    paddingVertical: 35,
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

  mensajeExito: {
    backgroundColor: '#E8F5E9',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  textoExito: {
    flex: 1,
    color: '#2E7D32',
    fontSize: 14,
    lineHeight: 20,
  },

  vacio: {
    alignItems: 'center',
    paddingVertical: 25,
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
});