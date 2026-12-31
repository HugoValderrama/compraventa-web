import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Boton, Campo, HojaInferior } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { USAR_API } from '@/services/api';
import {
    actualizarPerfil,
    fechaChileAIso,
    formatearFechaChile,
    obtenerPerfilEditable,
    separarNombreCompleto,
} from '@/services/perfil';

type Datos = {
    nombreCompleto: string;
    fechaNacimiento: string; // DD/MM/YYYY
    direccionActual: string;
};

type Props = {
    visible: boolean;
    onCerrar: () => void;
    datosIniciales: Datos;
    onGuardado: (nuevosDatos: Datos) => void;
};

const VACIO = { nombre1: '', nombre2: '', apellido1: '', apellido2: '', nacimiento: '' };

export function ModalEditarPerfil({ visible, onCerrar, datosIniciales, onGuardado }: Props) {
    const [form, setForm] = useState(VACIO);
    const [cargando, setCargando] = useState(false);
    const [listo, setListo] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');
    const { height } = useWindowDimensions();

    const cambiar = (campo: keyof typeof VACIO) => (valor: string) =>
        setForm((actual) => ({ ...actual, [campo]: valor }));

    useEffect(() => {
        if (!visible) return;
        let vigente = true;
        setForm(VACIO);
        setError('');
        setListo(false);

        if (!USAR_API) {
            const fecha = datosIniciales.fechaNacimiento;
            let partes = { nombre1: datosIniciales.nombreCompleto, nombre2: null as string | null, apellido1: '', apellido2: null as string | null };
            try {
                partes = separarNombreCompleto(datosIniciales.nombreCompleto);
            } catch {
                // Con una sola palabra queda como primer nombre
            }
            setForm({
                nombre1: partes.nombre1,
                nombre2: partes.nombre2 ?? '',
                apellido1: partes.apellido1,
                apellido2: partes.apellido2 ?? '',
                nacimiento: fecha === 'No registrada' ? '' : fecha,
            });
            setListo(true);
            return;
        }

        setCargando(true);
        obtenerPerfilEditable()
            .then((p) => {
                if (!vigente) return;
                setForm({
                    nombre1: p.nombre1,
                    nombre2: p.nombre2 ?? '',
                    apellido1: p.apellido1,
                    apellido2: p.apellido2 ?? '',
                    nacimiento: p.fechaNacimiento ? formatearFechaChile(p.fechaNacimiento) : '',
                });
                setListo(true);
            })
            .catch((e: any) => vigente && setError(e?.message ?? 'No se pudo cargar el perfil.'))
            .finally(() => vigente && setCargando(false));

        return () => { vigente = false; };
        // Solo al abrir, para no pisar lo que se está escribiendo
    }, [visible]);

    const manejarGuardar = async () => {
        const nombre1 = form.nombre1.trim();
        const nombre2 = form.nombre2.trim();
        const apellido1 = form.apellido1.trim();
        const apellido2 = form.apellido2.trim();

        if (!nombre1 || !apellido1) {
            setError('El primer nombre y el primer apellido son obligatorios.');
            return;
        }

        setError('');
        setGuardando(true);

        try {
            if (USAR_API) {
                const fechaNacimiento = fechaChileAIso(form.nacimiento);
                if (!fechaNacimiento) throw new Error('La fecha de nacimiento es obligatoria.');

                await actualizarPerfil({
                    nombre1,
                    nombre2: nombre2 || null,
                    apellido1,
                    apellido2: apellido2 || null,
                    fechaNacimiento,
                });
            }

            onGuardado({
                nombreCompleto: [nombre1, nombre2, apellido1, apellido2].filter(Boolean).join(' '),
                fechaNacimiento: form.nacimiento.trim() || 'No registrada',
                direccionActual: datosIniciales.direccionActual,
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
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <ScrollView
                    style={{ maxHeight: height * 0.7 }}
                    contentContainerStyle={{ gap: espacio.m }}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={estilos.manilla} />
                    <Text style={estilos.titulo}>Editar perfil</Text>

                    <Campo etiqueta="Primer nombre" value={form.nombre1} onChangeText={cambiar('nombre1')} />
                    <Campo etiqueta="Segundo nombre (opcional)" value={form.nombre2} onChangeText={cambiar('nombre2')} />
                    <Campo etiqueta="Primer apellido" value={form.apellido1} onChangeText={cambiar('apellido1')} />
                    <Campo etiqueta="Segundo apellido (opcional)" value={form.apellido2} onChangeText={cambiar('apellido2')} />
                    <Campo
                        etiqueta="Fecha de nacimiento"
                        placeholder="01/01/2000"
                        value={form.nacimiento}
                        onChangeText={cambiar('nacimiento')}
                        keyboardType="numbers-and-punctuation"
                    />

                    {error ? <Text style={estilos.error}>{error}</Text> : null}

                    <View style={{ marginTop: espacio.s, gap: espacio.m }}>
                        <Boton
                            texto={cargando ? 'Cargando...' : guardando ? 'Guardando...' : 'Guardar cambios'}
                            onPress={manejarGuardar}
                            deshabilitado={!listo || guardando}
                        />
                        <Pressable accessibilityRole="button" onPress={onCerrar} style={estilos.botonCancelar}>
                            <Text style={estilos.textoCancelar}>Cancelar</Text>
                        </Pressable>
                    </View>
                </ScrollView>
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
