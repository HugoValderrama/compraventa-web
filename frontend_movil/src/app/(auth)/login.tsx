
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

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

// Formato del RUN, sin validar matemáticamente el DV.
function formatearRun(valor: string) {
  const limpio = valor
    .toUpperCase()
    .replace(/[^0-9K]/g, '')
    .slice(0, 9);

  if (limpio.length <= 1) return limpio.replace(/\D/g, '');

  const cuerpo = limpio.slice(0, -1).replace(/\D/g, '');
  const dv = limpio.slice(-1);

  return `${cuerpo}-${dv}`;
}

export default function Login() {
  const { iniciarSesion, iniciarSesionApi, explorar } = useApp();
  const { motivo } = useLocalSearchParams<{ motivo?: string }>();

  const [run, setRun] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mostrarClave, setMostrarClave] = useState(false);

  // Validaciones del formulario.
  const runCompleto = /^\d{7,8}-[0-9K]$/.test(run);

  const formularioValido =
    runCompleto && clave.length > 0;

  const entrar = async () => {
    if (cargando) return;

    setError('');

    if (!run.trim() || !clave) {
      setError('Completa todos los campos.');
      return;
    }

    if (!runCompleto) {
      setError('Ingresa un RUN con formato válido.');
      return;
    }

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
    <KeyboardAvoidingView
      style={estilos.pantalla}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={estilos.contenedor}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo y nombre */}
        <View style={estilos.encabezado}>
          <Image
            source={require('../../../assets/images/logo.png')}
            style={estilos.logo}
            resizeMode="contain"
          />

          <Text style={estilos.nombre}>
            LAGUITO LIBRE
          </Text>
        </View>

        {/* Formulario */}
        <View style={estilos.formulario}>
          <Tarjeta>
            {USAR_API ? (
              <>
                <Text style={estilos.titulo}>
                  Iniciar sesión
                </Text>

                {motivo === 'clave' ? (
                  <Text style={{ color: colores.textoSecundario }}>
                    Contraseña actualizada. Inicia sesión de nuevo.
                  </Text>
                ) : null}

                {/* RUN */}
                <View style={estilos.grupoCampo}>
                  <Text style={estilos.etiqueta}>RUN</Text>

                  <TextInput
                    style={[
                      estilos.input,
                      run.length >= 9 && !runCompleto
                        ? estilos.inputError
                        : null,
                    ]}
                    placeholder="12345678-9"
                    placeholderTextColor={colores.textoSecundario}
                    accessibilityLabel="RUN"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={12}
                    value={run}
                    onChangeText={(valor) => {
                      setRun(formatearRun(valor));
                      setError('');
                    }}
                  />

                  {run.length >= 9 && !runCompleto ? (
                    <Text style={estilos.error}>
                      Revisa el formato del RUN.
                    </Text>
                  ) : null}
                </View>

                {/* Contraseña */}
                <View style={estilos.grupoCampo}>
                  <Text style={estilos.etiqueta}>
                    Contraseña
                  </Text>

                  <View style={estilos.campoClave}>
                    <TextInput
                      style={estilos.inputClave}
                      placeholder="••••••••"
                      placeholderTextColor={colores.textoSecundario}
                      accessibilityLabel="Contraseña"
                      secureTextEntry={!mostrarClave}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={clave}
                      onChangeText={(valor) => {
                        setClave(valor);
                        setError('');
                      }}
                      onSubmitEditing={entrar}
                    />

                    <Pressable
                      onPress={() => setMostrarClave(!mostrarClave)}
                      style={estilos.botonOjo}
                      accessibilityRole="button"
                      accessibilityLabel={
                        mostrarClave
                          ? 'Ocultar contraseña'
                          : 'Mostrar contraseña'
                      }
                    >
                      <Ionicons
                        name={
                          mostrarClave
                            ? 'eye-off-outline'
                            : 'eye-outline'
                        }
                        size={23}
                        color={colores.textoSecundario}
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Mensaje de error */}
                {error ? (
                  <Text style={estilos.error}>
                    {error}
                  </Text>
                ) : null}

                {/* Iniciar sesión */}
                <Boton
                  texto={
                    cargando
                      ? 'Iniciando sesión…'
                      : 'Iniciar sesión'
                  }
                  onPress={entrar}
                  deshabilitado={
                    !formularioValido || cargando
                  }
                />

                {/* Crear cuenta */}
                <Pressable
                  style={estilos.botonRegistro}
                  accessibilityRole="button"
                  onPress={() => router.push('/registro')}
                >
                  <Text style={estilos.enlace}>
                    Crear cuenta
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={estilos.titulo}>
                  Entrar como (prueba)
                </Text>

                {opciones.map(([texto, roles]) => (
                  <Boton
                    key={texto}
                    texto={texto}
                    onPress={() => {
                      iniciarSesion(roles);
                      router.replace(inicio[roles[0]]);
                    }}
                  />
                ))}
              </>
            )}

            <Pressable
              style={estilos.botonRegistro}
              accessibilityRole="button"
              onPress={() => { explorar(); router.replace('/'); }}
            >
              <Text style={estilos.enlace}>Explorar sin cuenta</Text>
            </Pressable>

          </Tarjeta>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colores.fondo,
  },

  contenedor: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: espacio.l,
    paddingVertical: 40,
  },

  encabezado: {
    alignItems: 'center',
    marginBottom: 28,
    gap: 20,
  },

  logo: {
    width: 130,
    height: 130,
  },

  nombre: {
    color: colores.blanco,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },

  formulario: {
    width: '100%',
    maxWidth: 450,
    alignSelf: 'center',
  },

  titulo: {
    fontSize: 24,
    fontWeight: '700',
    color: colores.texto,
    marginBottom: 8,
  },

  grupoCampo: {
    gap: 8,
    marginBottom: 4,
  },

  etiqueta: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.textoSecundario,
  },

  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colores.texto,
    backgroundColor: colores.blanco,
  },

  inputError: {
    borderColor: '#C62828',
  },

  campoClave: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
    backgroundColor: colores.blanco,
  },

  inputClave: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colores.texto,
  },

  botonOjo: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },

  botonRegistro: {
    alignItems: 'center',
    paddingVertical: 14,
  },

  enlace: {
    color: colores.primario,
    fontSize: 17,
    fontWeight: '700',
  },

  error: {
    color: '#C62828',
    fontSize: 14,
  },
});
