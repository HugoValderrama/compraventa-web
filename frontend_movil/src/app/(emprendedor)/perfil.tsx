import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/base';
import { ModalEditarPerfil } from '@/components/editar-perfil';
import { colores, espacio } from '@/constants/tema';
import { inicio, useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import { obtenerMiEmpresa } from '@/services/perfil';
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

const OPCIONES_ACTIVIDAD_EMPRENDEDOR: OpcionMenu[] = [
    { titulo: 'Mis compras', ruta: '/(cliente)/compras' as Href },
    { titulo: 'Mis ventas', ruta: '/pedidos' as Href },
    { titulo: 'Mis reseñas', ruta: '/calificaciones' as Href },
    { titulo: 'Mis cotizaciones', ruta: '/cotizaciones-recibidas' as Href },
    { titulo: 'Mis preguntas', ruta: '/preguntas-pendientes' as Href },
    { titulo: 'Mensajería', ruta: '/mensajeria' as Href },
];

const OPCIONES_CUENTA: OpcionMenu[] = [
    { titulo: 'Mis direcciones', ruta: '/(cliente)/direcciones' as Href },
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

export default function PerfilEmprendedor() {
    const { usuario, modo, cambiarModo, cerrarSesion, listo } = useApp();
    const [perfil, setPerfil] = useState<PerfilDetalle | null>(null);
    const [cargando, setCargando] = useState(false);
    const [modalEditarVisible, setModalEditarVisible] = useState(false);
    const [tiendaFisica, setTiendaFisica] = useState<string | null>(null);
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

            Promise.all([
                obtenerMiPerfil().catch(() => null),
                obtenerMiEmpresa().catch(() => null),
            ])
                .then(([datosPerfil, datosEmpresa]) => {
                    if (!activo) return;
                    if (datosPerfil) setPerfil(datosPerfil);
                    if (datosEmpresa) {
                        setTiendaFisica(
                            datosEmpresa.direccionLocal?.trim()
                                ? datosEmpresa.direccionLocal
                                : datosEmpresa.razonSocial
                        );
                    } else {
                        setTiendaFisica(null);
                    }
                })
                .finally(() => {
                    if (activo) setCargando(false);
                });

            return () => {
                activo = false;
            };
        }, [usuario])
    );


    if (!listo || !usuario) {
        return <View style={{ flex: 1, backgroundColor: colores.fondo }} />;
    }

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
            {/* Tarjeta 1: Datos del emprendedor + estado de tienda física */}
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

                    <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push('/tienda-fisica' as Href)}
                        style={({ pressed }) => [estilos.botonTienda, pressed && { opacity: 0.7 }]}
                    >
                        <Text style={estilos.textoTienda}>
                            Tienda física: {tiendaFisica ?? 'sin completar'}
                        </Text>
                    </Pressable>
                </View>

                <View style={{ marginTop: espacio.s }}>
                    <Boton
                        texto="Editar perfil"
                        secundario
                        onPress={() => setModalEditarVisible(true)}
                    />
                </View>
            </Tarjeta>

            {/* Tarjeta 2: Actividad del emprendedor */}
            <Tarjeta>
                {OPCIONES_ACTIVIDAD_EMPRENDEDOR.map((opcion) => (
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
                        router.replace('/login');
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
    botonTienda: {
        marginTop: 6,
        paddingVertical: 2,
    },
    textoTienda: {
        fontSize: 14,
        fontWeight: '700',
        color: colores.primario,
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
