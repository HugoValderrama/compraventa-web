import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { ModalEditarPerfil } from '@/components/editar-perfil';
import { PantallaProvisional } from '@/components/pantalla-provisional';
import { colores, espacio } from '@/constants/tema';
import { inicio, useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import {
    formatearFechaChile,
    obtenerAnio,
    obtenerMiPerfil,
    type PerfilDetalle,
} from '@/services/perfil';

type OpcionMenu = {
    titulo: string;
    ruta: Href;
};

const OPCIONES_ACTIVIDAD: OpcionMenu[] = [
    { titulo: 'Mis compras', ruta: '/compras' },
    { titulo: 'Mis cotizaciones', ruta: '/cotizaciones' },
    { titulo: 'Mis preguntas', ruta: '/preguntas' },
    { titulo: 'Mis reseñas', ruta: '/resenas' },
    { titulo: 'Mensajería', ruta: '/mensajeria' },
];

const OPCIONES_CUENTA: OpcionMenu[] = [
    { titulo: 'Mis direcciones', ruta: '/direcciones' },
    { titulo: 'Teléfonos', ruta: '/telefonos' as Href },
    { titulo: 'Correos', ruta: '/correos' as Href },
    { titulo: 'Cambiar contraseña', ruta: '/cambiar-contrasena' as Href },
];

function FilaOpcion({ titulo, ruta }: OpcionMenu) {
    return (
        <Pressable
            accessibilityRole="button"
            onPress={() => router.push(ruta)}
            style={({ pressed }) => [estilos.fila, pressed && { opacity: 0.6 }]}
        >
            <Text style={estilos.filaTexto}>{titulo}</Text>
            <Ionicons name="chevron-forward" size={18} color={colores.primario} />
        </Pressable>
    );
}

export default function Perfil() {
    const { usuario, modo, cambiarModo, cerrarSesion, listo } = useApp();
    const [perfil, setPerfil] = useState<PerfilDetalle | null>(null);
    const [cargando, setCargando] = useState(false);
    const [modalEditarVisible, setModalEditarVisible] = useState(false);
    const [overrideLocal, setOverrideLocal] = useState<{
        nombreCompleto: string;
        fechaNacimiento: string;
        direccionActual: string;
    } | null>(null);

    useFocusEffect(
        useCallback(() => {
            if (!usuario || !USAR_API) return;
            let activo = true;
            setCargando(true);

            obtenerMiPerfil()
                .then((datos) => {
                    if (activo) setPerfil(datos);
                })
                .catch(() => {})
                .finally(() => {
                    if (activo) setCargando(false);
                });

            return () => {
                activo = false;
            };
        }, [usuario])
    );

    if (!listo) {
        return <View style={{ flex: 1, backgroundColor: colores.fondo }} />;
    }

    // Modo visitante
    if (!usuario) {
        return (
            <View style={{ flex: 1, backgroundColor: colores.fondo }}>
                <PantallaProvisional titulo="Mi perfil" enlaces={[]} />

                <View style={{ padding: espacio.l, gap: espacio.m }}>
                    <Boton texto="Iniciar sesión" onPress={() => router.push('/login')} />
                    <Boton
                        texto="Crear cuenta"
                        secundario
                        onPress={() => router.push('/registro')}
                    />
                </View>
            </View>
        );
    }

    // Combinamos datos reales de la API con respaldo de sesión y ediciones locales
    const nombreCompleto =
        overrideLocal?.nombreCompleto ??
        (perfil ? `${perfil.nombres} ${perfil.apellidos}`.trim() : usuario.nombre);
    const runMostrado = perfil?.run ?? String(usuario.id);
    const correoMostrado = perfil?.correos?.[0] ?? usuario.correo ?? 'correo@ejemplo.cl';
    const nacimientoMostrado =
        overrideLocal?.fechaNacimiento ??
        (perfil?.fechaNacimiento
            ? formatearFechaChile(perfil.fechaNacimiento)
            : usuario.fechaNacimiento ?? '01/01/2000');
    const registroMostrado = perfil?.fechaRegistro
        ? obtenerAnio(perfil.fechaRegistro)
        : String(usuario.anioRegistro ?? '2026');
    const direccionMostrada =
        overrideLocal?.direccionActual ??
        (perfil?.direccionPrincipal && perfil.direccionPrincipal.trim() !== ''
            ? perfil.direccionPrincipal
            : usuario.direccionActual ?? 'Sin dirección registrada');

    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: colores.fondo }}
            contentContainerStyle={estilos.contenedor}
            showsVerticalScrollIndicator={false}
        >
            {/* Tarjeta 1: Datos principales del usuario */}
            <Tarjeta>
                <View style={{ gap: 4 }}>
                    <View style={estilos.encabezadoTarjeta}>
                        <Text style={estilos.nombre}>{nombreCompleto}</Text>
                        {cargando && <ActivityIndicator size="small" color={colores.primario} />}
                    </View>

                    <Text style={estilos.datoSecundario}>
                        RUN {runMostrado} · {correoMostrado}
                    </Text>
                    <Text style={estilos.datoSecundario}>
                        Nacimiento: {nacimientoMostrado} · Registro: {registroMostrado}
                    </Text>
                    <Text style={estilos.datoSecundario}>
                        Dirección actual: {direccionMostrada}
                    </Text>
                </View>

                <View style={{ marginTop: espacio.s }}>
                    <Boton
                        texto="Editar perfil"
                        secundario
                        onPress={() => setModalEditarVisible(true)}
                    />
                </View>
            </Tarjeta>

            {/* Tarjeta 2: Actividad del cliente */}
            <Tarjeta>
                {OPCIONES_ACTIVIDAD.map((opcion) => (
                    <FilaOpcion key={opcion.titulo} {...opcion} />
                ))}
            </Tarjeta>

            {/* Tarjeta 3: Configuración y seguridad */}
            <Tarjeta>
                {OPCIONES_CUENTA.map((opcion) => (
                    <FilaOpcion key={opcion.titulo} {...opcion} />
                ))}
            </Tarjeta>

            {/* Acciones de sesión y cambio de rol */}
            <View style={{ gap: espacio.m, marginTop: espacio.s }}>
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

            <ModalEditarPerfil
                visible={modalEditarVisible}
                onCerrar={() => setModalEditarVisible(false)}
                datosIniciales={{
                    nombreCompleto,
                    fechaNacimiento: nacimientoMostrado,
                    direccionActual: direccionMostrada,
                }}
                onGuardado={(nuevos) => {
                    setOverrideLocal(nuevos);
                    if (USAR_API) {
                        obtenerMiPerfil().then(setPerfil).catch(() => {});
                    }
                }}
            />
        </ScrollView>
    );
}

const estilos = StyleSheet.create({
    contenedor: {
        padding: espacio.l,
        gap: espacio.m,
        paddingBottom: 32,
    },
    encabezadoTarjeta: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    nombre: {
        fontSize: 20,
        fontWeight: '700',
        color: colores.texto,
        flex: 1,
    },
    datoSecundario: {
        fontSize: 13,
        color: colores.textoSecundario,
        lineHeight: 19,
    },
    fila: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 6,
    },
    filaTexto: {
        fontSize: 16,
        color: colores.texto,
        fontWeight: '400',
    },
});
