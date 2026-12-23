
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  type TextInputProps,
} from 'react-native';

import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useApp, inicio } from '@/context/app';
import { api, USAR_API } from '@/services/api';
import { colores } from '@/constants/tema';
import { Boton, Tarjeta } from '@/components/base';

type TipoUsuario = 'cliente' | 'emprendedor';

// Formato del RUN, sin validar matemáticamente el DV.
function formatearRun(valor: string) {
  const limpio = valor
    .toUpperCase()
    .replace(/[^0-9K]/g, '')
    .slice(0, 9);

  if (limpio.length <= 1) return limpio;

  const cuerpo = limpio.slice(0, -1).replace(/\D/g, '');
  const dv = limpio.slice(-1);

  return `${cuerpo}-${dv}`;
}

// Formato DD/MM/AAAA.
function formatearFecha(valor: string) {
  const numeros = valor.replace(/\D/g, '').slice(0, 8);

  if (numeros.length <= 2) return numeros;

  if (numeros.length <= 4) {
    return `${numeros.slice(0, 2)}/${numeros.slice(2)}`;
  }

  return `${numeros.slice(0, 2)}/${numeros.slice(2, 4)}/${numeros.slice(4)}`;
}

// Comprueba que la fecha exista y que el usuario tenga 18 años.
function validarFecha(valor: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) return false;

  const [dia, mes, anio] = valor.split('/').map(Number);

  if (anio < 1900) return false;

  const fecha = new Date(anio, mes - 1, dia);
  const hoy = new Date();

  if (
    fecha.getDate() !== dia ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getFullYear() !== anio ||
    fecha > hoy
  ) {
    return false;
  }

  let edad = hoy.getFullYear() - anio;

  if (
    hoy.getMonth() < mes - 1 ||
    (hoy.getMonth() === mes - 1 && hoy.getDate() < dia)
  ) {
    edad--;
  }

  return edad >= 18;
}

function Campo({
  etiqueta,
  error,
  ...props
}: TextInputProps & {
  etiqueta: string;
  error?: string;
}) {
  return (
    <View style={e.grupoCampo}>
      <Text style={e.etiqueta}>{etiqueta}</Text>

      <TextInput
        {...props}
        accessibilityLabel={etiqueta}
        placeholderTextColor="#999999"
        style={[e.campo, error ? e.campoError : null]}
      />

      {error ? (
        <Text style={e.error}>{error}</Text>
      ) : null}
    </View>
  );
}

function CampoClave({
  etiqueta,
  valor,
  onChange,
  error,
}: {
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={e.grupoCampo}>
      <Text style={e.etiqueta}>{etiqueta}</Text>

      <View style={[e.contenedorClave, error ? e.campoError : null]}>
        <TextInput
          accessibilityLabel={etiqueta}
          value={valor}
          onChangeText={onChange}
          placeholder="Ingresa tu contraseña"
          placeholderTextColor="#999999"
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          style={e.inputClave}
        />

        <Pressable
          onPress={() => setVisible(!visible)}
          accessibilityRole="button"
          accessibilityLabel={
            visible ? 'Ocultar contraseña' : 'Mostrar contraseña'
          }
          hitSlop={8}
        >
          <Ionicons
            name={visible ? 'eye-off-outline' : 'eye-outline'}
            size={22}
            color={colores.textoSecundario}
          />
        </Pressable>
      </View>

      {error ? (
        <Text style={e.error}>{error}</Text>
      ) : null}
    </View>
  );
}

export default function Pantalla() {
  const router = useRouter();

  const { iniciarSesion, iniciarSesionApi } = useApp();

  const [tipoUsuario, setTipoUsuario] =
    useState<TipoUsuario>('cliente');

  const [run, setRun] = useState('');

  const [nombre1, setNombre1] = useState('');
  const [nombre2, setNombre2] = useState('');
  const [apellido1, setApellido1] = useState('');
  const [apellido2, setApellido2] = useState('');

  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [fecha, setFecha] = useState('');

  const [clave, setClave] = useState('');
  const [confirmarClave, setConfirmarClave] = useState('');

  const [aceptaTerminos, setAceptaTerminos] = useState(false);

  const [cargando, setCargando] = useState(false);
  const [errorApi, setErrorApi] = useState('');
  const [cuentaCreada, setCuentaCreada] = useState(false);

  // Validaciones del formulario.
  const runCompleto = /^\d{7,8}-[0-9K]$/.test(run);

  const validarNombre = (valor: string) =>
    valor.trim().length > 0 &&
    valor === valor.trimStart() &&
    /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' -]+$/.test(valor);

  const nombresValidos =
    validarNombre(nombre1) &&
    validarNombre(apellido1) &&
    (nombre2 === '' || validarNombre(nombre2)) &&
    (apellido2 === '' || validarNombre(apellido2));

  const correoValido =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim());

  const telefonoValido = /^\d{8}$/.test(telefono);

  const edadValida = validarFecha(fecha);

  const claveValida =
    clave.length >= 8 &&
    /[a-zA-Z]/.test(clave) &&
    /\d/.test(clave);

  const clavesCoinciden =
    confirmarClave.length > 0 &&
    clave === confirmarClave;

  const formularioValido =
    runCompleto &&
    nombresValidos &&
    correoValido &&
    telefonoValido &&
    edadValida &&
    claveValida &&
    clavesCoinciden &&
    aceptaTerminos;

  const crearCuenta = async () => {
    if (!formularioValido || cargando || cuentaCreada) return;

    setErrorApi('');
    setCargando(true);

    try {
      if (USAR_API) {
        const [dia, mes, anio] = fecha.split('/');

        await api('/api/auth/registro', {
          metodo: 'POST',
          auth: false,
          cuerpo: {
            run: run.replace(/\./g, '').trim(),
            nombre1: nombre1.trim(),
            nombre2: nombre2.trim() || null,
            apellido1: apellido1.trim(),
            apellido2: apellido2.trim() || null,
            correo: correo.trim(),
            telefono,
            fechanac: `${anio}-${mes}-${dia}`,
            clave,
            confirmarClave,
            rol:
              tipoUsuario === 'emprendedor'
                ? 'Emprendedor'
                : 'Cliente',
            aceptaTerminos,
          },
        });

        setCuentaCreada(true);

        // Iniciar sesión después del registro.
        try {
          const rol = await iniciarSesionApi(run, clave);

          router.replace(inicio[rol]);
        } catch {
          setErrorApi(
            'Tu cuenta fue creada correctamente, pero no se pudo iniciar sesión. Ingresa desde el Login.'
          );
        }
      } else {
        // Modo demostración: no crea una cuenta real.
        if (Platform.OS === 'web') {
  iniciarSesion([tipoUsuario]);
  router.replace(inicio[tipoUsuario]);
  return;
}
        Alert.alert(
          'Modo demostración',
          'El formulario es válido, pero no se creará una cuenta en la base de datos.',
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Continuar',
              onPress: () => {
                iniciarSesion([tipoUsuario]);
                router.replace(inicio[tipoUsuario]);
              },
            },
          ]
        );
      }
    } catch (err) {
      setErrorApi(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al registrar la cuenta.'
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={e.pantalla}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={e.contenido}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo y título */}
        <View style={e.encabezado}>
          <Image
            source={require('../../../assets/images/logo.png')}
            style={e.logo}
            resizeMode="contain"
          />

          <Text style={e.marca}>LAGUITO LIBRE</Text>
        </View>

        <View style={e.formulario}>
          <Tarjeta>
            <Text style={e.titulo}>Crear cuenta</Text>

            {/* Selector del tipo de usuario */}
            <View style={e.selector}>
              {(['cliente', 'emprendedor'] as const).map((tipo) => (
                <Pressable
                  key={tipo}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: tipoUsuario === tipo,
                  }}
                  onPress={() => setTipoUsuario(tipo)}
                  style={[
                    e.opcion,
                    tipoUsuario === tipo && e.opcionActiva,
                  ]}
                >
                  <Text
                    style={[
                      e.textoOpcion,
                      tipoUsuario === tipo && e.textoOpcionActivo,
                    ]}
                  >
                    {tipo === 'cliente' ? 'Cliente' : 'Emprendedor'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* RUN */}
            <Campo
              etiqueta="RUN"
              placeholder="12345678-9"
              value={run}
              onChangeText={(valor) => setRun(formatearRun(valor))}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              error={
                run.length >= 9 && !runCompleto
                  ? 'Revisa el formato del RUN.'
                  : undefined
              }
            />

            <Text style={e.ayuda}>Ej: 12.345.678-9</Text>

            {/* Nombres */}
            <Campo
              etiqueta="Primer nombre"
              placeholder="Ingresa tu primer nombre"
              value={nombre1}
              onChangeText={setNombre1}
              autoCapitalize="words"
              maxLength={50}
              error={
                nombre1 !== '' && !validarNombre(nombre1)
                  ? 'Ingresa un nombre válido.'
                  : undefined
              }
            />

            <Campo
              etiqueta="Segundo nombre (opcional)"
              placeholder="Ingresa tu segundo nombre"
              value={nombre2}
              onChangeText={setNombre2}
              autoCapitalize="words"
              maxLength={50}
              error={
                nombre2 !== '' && !validarNombre(nombre2)
                  ? 'Ingresa un nombre válido.'
                  : undefined
              }
            />

            {/* Apellidos */}
            <Campo
              etiqueta="Primer apellido"
              placeholder="Ingresa tu primer apellido"
              value={apellido1}
              onChangeText={setApellido1}
              autoCapitalize="words"
              maxLength={50}
              error={
                apellido1 !== '' && !validarNombre(apellido1)
                  ? 'Ingresa un apellido válido.'
                  : undefined
              }
            />

            <Campo
              etiqueta="Segundo apellido (opcional)"
              placeholder="Ingresa tu segundo apellido"
              value={apellido2}
              onChangeText={setApellido2}
              autoCapitalize="words"
              maxLength={50}
              error={
                apellido2 !== '' && !validarNombre(apellido2)
                  ? 'Ingresa un apellido válido.'
                  : undefined
              }
            />

            {/* Correo */}
            <Campo
              etiqueta="Correo electrónico"
              placeholder="ejemplo@correo.cl"
              value={correo}
              onChangeText={setCorreo}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              error={
                correo !== '' && !correoValido
                  ? 'Ingresa un correo válido.'
                  : undefined
              }
            />

            {/* Fecha de nacimiento */}
            <Campo
              etiqueta="Fecha de nacimiento"
              placeholder="DD/MM/AAAA"
              value={fecha}
              onChangeText={(valor) => setFecha(formatearFecha(valor))}
              keyboardType="number-pad"
              maxLength={10}
              error={
                fecha.length === 10 && !edadValida
                  ? 'Fecha inválida o edad inferior a 18 años.'
                  : undefined
              }
            />

            <Text style={e.ayuda}>
              Debes tener 18 años o más para registrarte.
            </Text>

            {/* Teléfono */}
            <View style={e.grupoCampo}>
              <Text style={e.etiqueta}>Teléfono celular</Text>

              <View style={e.contenedorTelefono}>
                <Text style={e.prefijo}>+56 9</Text>

                <TextInput
                  accessibilityLabel="Teléfono celular"
                  placeholder="12345678"
                  placeholderTextColor="#999999"
                  keyboardType="number-pad"
                  value={telefono}
                  onChangeText={(valor) =>
                    setTelefono(valor.replace(/\D/g, '').slice(0, 8))
                  }
                  maxLength={8}
                  style={e.inputTelefono}
                />
              </View>

              <Text style={e.ayuda}>
                Ingresa los 8 dígitos de tu número.
              </Text>
            </View>

            {/* Contraseña */}
            <CampoClave
              etiqueta="Contraseña"
              valor={clave}
              onChange={setClave}
              error={
                clave !== '' && !claveValida
                  ? 'La contraseña no cumple los requisitos.'
                  : undefined
              }
            />

            <Text style={e.ayuda}>
              Mínimo 8 caracteres, una letra y un número.
            </Text>

            <CampoClave
              etiqueta="Confirmar contraseña"
              valor={confirmarClave}
              onChange={setConfirmarClave}
              error={
                confirmarClave !== '' && !clavesCoinciden
                  ? 'Las contraseñas no coinciden.'
                  : undefined
              }
            />

            {/* Información del emprendedor */}
            {tipoUsuario === 'emprendedor' && (
              <View style={e.infoEmprendedor}>
                <Ionicons
                  name="storefront-outline"
                  size={24}
                  color={colores.primario}
                />

                <View style={{ flex: 1 }}>
                  <Text style={e.infoTitulo}>
                    Cuenta de emprendedor
                  </Text>

                  <Text style={e.infoTexto}>
                    El registro crea tu cuenta de emprendedor.
                    La asociación de empresas no está disponible
                    desde este formulario.
                  </Text>
                </View>
              </View>
            )}

            {/* Términos y condiciones */}
            <Pressable
              style={e.terminos}
              onPress={() => setAceptaTerminos(!aceptaTerminos)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: aceptaTerminos }}
            >
              <Ionicons
                name={
                  aceptaTerminos
                    ? 'checkbox'
                    : 'square-outline'
                }
                size={24}
                color={
                  aceptaTerminos
                    ? colores.primario
                    : colores.textoSecundario
                }
              />

              <Text style={e.textoTerminos}>
                Acepto los términos y condiciones
              </Text>
            </Pressable>

            {/* Error del servidor */}
            {errorApi !== '' && (
              <View style={e.alertaError}>
                <Ionicons
                  name="alert-circle-outline"
                  size={21}
                  color="#C62828"
                />

                <Text style={e.textoErrorApi}>{errorApi}</Text>
              </View>
            )}

            {/* Crear cuenta */}
            <Boton
              texto={
                cuentaCreada
                  ? 'Cuenta creada'
                  : cargando
                    ? 'Creando cuenta...'
                    : 'Crear cuenta →'
              }
              onPress={crearCuenta}
              deshabilitado={
                !formularioValido || cargando || cuentaCreada
              }
            />

            {/* Volver al Login */}
            <Pressable
              onPress={() => router.replace('/login')}
              accessibilityRole="button"
              disabled={cargando}
            >
              <Text style={e.iniciarSesion}>
                Iniciar sesión
              </Text>
            </Pressable>
          </Tarjeta>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const e = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colores.fondo,
  },

  contenido: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 55,
    paddingBottom: 35,
  },

  encabezado: {
    alignItems: 'center',
    marginBottom: 22,
  },

  logo: {
    width: 90,
    height: 90,
  },

  marca: {
    color: colores.blanco,
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 8,
  },

  formulario: {
    width: '100%',
    maxWidth: 460,
  },

  titulo: {
    fontSize: 25,
    fontWeight: 'bold',
    color: colores.texto,
    textAlign: 'center',
    marginBottom: 5,
  },

  selector: {
    flexDirection: 'row',
    backgroundColor: '#E5F3FC',
    borderRadius: 10,
    padding: 4,
    marginBottom: 5,
  },

  opcion: {
    flex: 1,
    minHeight: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },

  opcionActiva: {
    backgroundColor: colores.primario,
  },

  textoOpcion: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.primario,
  },

  textoOpcionActivo: {
    color: colores.blanco,
  },

  grupoCampo: {
    gap: 6,
  },

  etiqueta: {
    fontSize: 14,
    fontWeight: '600',
    color: colores.textoSecundario,
  },

  campo: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colores.texto,
    backgroundColor: colores.blanco,
  },

  campoError: {
    borderColor: '#C62828',
  },

  ayuda: {
    fontSize: 12,
    color: colores.textoSecundario,
  },

  error: {
    fontSize: 12,
    color: '#C62828',
  },

  contenedorClave: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colores.blanco,
  },

  inputClave: {
    flex: 1,
    minHeight: 48,
    fontSize: 15,
    color: colores.texto,
  },

  contenedorTelefono: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 12,
  },

  prefijo: {
    fontSize: 15,
    color: colores.texto,
    fontWeight: '600',
    paddingRight: 12,
    borderRightWidth: 1,
    borderRightColor: colores.borde,
  },

  inputTelefono: {
    flex: 1,
    minHeight: 48,
    paddingLeft: 12,
    fontSize: 15,
    color: colores.texto,
  },

  terminos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginVertical: 6,
  },

  textoTerminos: {
    flex: 1,
    fontSize: 13,
    color: colores.texto,
  },

  iniciarSesion: {
    color: colores.primario,
    fontWeight: '700',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 8,
  },

  alertaError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },

  textoErrorApi: {
    flex: 1,
    color: '#C62828',
    fontSize: 13,
  },

  infoEmprendedor: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E5F3FC',
    padding: 12,
    borderRadius: 8,
    gap: 10,
  },

  infoTitulo: {
    color: colores.primario,
    fontSize: 14,
    fontWeight: 'bold',
  },

  infoTexto: {
    fontSize: 12,
    color: colores.textoSecundario,
    marginTop: 4,
  },
});
