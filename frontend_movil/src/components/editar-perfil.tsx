import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton, Campo, HojaInferior } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { USAR_API } from '@/services/api';
import {
    actualizarPerfil,
    fechaChileAIso,
    separarNombreCompleto,
} from '@/services/perfil';

type Props = {
    visible: boolean;
    onCerrar: () => void;
    datosIniciales: {
        nombreCompleto: string;
        fechaNacimiento: string; // DD/MM/YYYY
        direccionActual: string;
    };
    onGuardado: (nuevosDatos: {
        nombreCompleto: string;
        fechaNacimiento: string;
        direccionActual: string;
    }) => void;
};

export function ModalEditarPerfil({ visible, onCerrar, datosIniciales, onGuardado }: Props) {
    const [nombre, setNombre] = useState('');
    const [nacimiento, setNacimiento] = useState('');
    const [direccion, setDireccion] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (visible) {
            setNombre(datosIniciales.nombreCompleto);
            setNacimiento(
                datosIniciales.fechaNacimiento === 'No registrada' ? '' : datosIniciales.fechaNacimiento
            );
            setDireccion(
                datosIniciales.direccionActual === 'Sin dirección registrada'
                    ? ''
                    : datosIniciales.direccionActual
            );
            setError('');
        }
    }, [visible, datosIniciales]);

    const manejarGuardar = async () => {
        if (!nombre.trim()) {
            setError('El nombre completo es obligatorio.');
            return;
        }

        setError('');
        setGuardando(true);

        try {
            if (USAR_API) {
                const partesNombre = separarNombreCompleto(nombre);
                await actualizarPerfil({
                    ...partesNombre,
                    fechaNacimiento: fechaChileAIso(nacimiento),
                });
            }

            onGuardado({
                nombreCompleto: nombre.trim(),
                fechaNacimiento: nacimiento.trim() || 'No registrada',
                direccionActual: direccion.trim() || 'Sin dirección registrada',
            });
            onCerrar();
        } catch (e: any) {
            setError(e?.message ?? 'No se pudieron guardar los cambios.');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <HojaInferior visible={visible} onCerrar={onCerrar}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ gap: espacio.m }}
            >
                {/* Indicador superior tipo BottomSheet */}
                <View style={estilos.manilla} />

                <Text style={estilos.titulo}>Editar perfil</Text>

                <Campo
                    etiqueta="Nombre completo"
                    placeholder="Nombre y apellidos"
                    value={nombre}
                    onChangeText={setNombre}
                />

                <Campo
                    etiqueta="Fecha de nacimiento"
                    placeholder="01/01/2000"
                    value={nacimiento}
                    onChangeText={setNacimiento}
                    keyboardType="numbers-and-punctuation"
                />

                <Campo
                    etiqueta="Dirección actual"
                    placeholder="Calle Ejemplo 123, Osorno"
                    value={direccion}
                    onChangeText={setDireccion}
                />

                {error ? <Text style={estilos.error}>{error}</Text> : null}

                <View style={{ marginTop: espacio.s, gap: espacio.m }}>
                    <Boton
                        texto={guardando ? 'Guardando...' : 'Guardar cambios'}
                        onPress={manejarGuardar}
                        deshabilitado={guardando}
                    />

                    <Pressable
                        accessibilityRole="button"
                        onPress={onCerrar}
                        style={estilos.botonCancelar}
                    >
                        <Text style={estilos.textoCancelar}>Cancelar</Text>
                    </Pressable>
                </View>
            </KeyboardAvoidingView>
        </HojaInferior>
    );
}

const estilos = StyleSheet.create({
    manilla: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: colores.borde,
        alignSelf: 'center',
        marginBottom: 4,
    },
    titulo: {
        fontSize: 20,
        fontWeight: '700',
        color: colores.texto,
    },
    error: {
        color: '#C62828',
        fontSize: 13,
    },
    botonCancelar: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: espacio.s,
    },
    textoCancelar: {
        color: colores.primario,
        fontWeight: '700',
        fontSize: 16,
    },
});
