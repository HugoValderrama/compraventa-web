import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { Boton, Campo, HojaInferior, Tarjeta } from '@/components/base';
import { colores, espacio, radio } from '@/constants/tema';
import { useApp } from '@/context/app';
import {
    actualizarDireccion,
    crearDireccion,
    obtenerComunasPorRegion,
    obtenerDirecciones,
    obtenerRegiones,
    separarCalleYNumero,
    type OpcionUbicacion,
} from '@/services/direcciones';

export default function FormularioDireccion() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    const navigation = useNavigation();
    const { usuario } = useApp();
    const esEdicion = Boolean(id);

    const [nombreCompleto, setNombreCompleto] = useState(usuario?.nombre ?? '');
    const [telefono, setTelefono] = useState('');
    const [calleNumero, setCalleNumero] = useState('');
    const [codigoPostal, setCodigoPostal] = useState('');
    const [predeterminada, setPredeterminada] = useState(false);

    const [regiones, setRegiones] = useState<OpcionUbicacion[]>([]);
    const [comunas, setComunas] = useState<OpcionUbicacion[]>([]);
    const [regionSeleccionada, setRegionSeleccionada] = useState<OpcionUbicacion | null>(null);
    const [comunaSeleccionada, setComunaSeleccionada] = useState<OpcionUbicacion | null>(null);

    const [cargandoRegiones, setCargandoRegiones] = useState(false);
    const [cargandoComunas, setCargandoComunas] = useState(false);
    const [modalActivo, setModalActivo] = useState<'region' | 'comuna' | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');

    useLayoutEffect(() => {
        navigation.setOptions({
            title: esEdicion ? 'Editar dirección' : 'Nueva dirección',
        });
    }, [navigation, esEdicion]);

    useEffect(() => {
        setCargandoRegiones(true);
        obtenerRegiones()
            .then(setRegiones)
            .catch(() => setError('No se pudieron cargar las regiones desde el servidor.'))
            .finally(() => setCargandoRegiones(false));
    }, []);

    useEffect(() => {
        if (!esEdicion || !id) return;
        obtenerDirecciones()
            .then(async (lista) => {
                const encontrada = lista.find((d) => String(d.id) === String(id));
                if (!encontrada) return;
                setCalleNumero(`${encontrada.calle} ${encontrada.numero}`);
                setCodigoPostal(String(encontrada.codigoPostal));
                if (encontrada.regionId) {
                    setRegionSeleccionada({ id: encontrada.regionId, nombre: encontrada.region });
                    const listaComunas = await obtenerComunasPorRegion(encontrada.regionId);
                    setComunas(listaComunas);
                    setComunaSeleccionada({ id: encontrada.comunaId, nombre: encontrada.comuna });
                }
            })
            .catch(() => {});
    }, [esEdicion, id]);

    const seleccionarRegion = async (reg: OpcionUbicacion) => {
        setRegionSeleccionada(reg);
        setComunaSeleccionada(null);
        setModalActivo(null);
        setCargandoComunas(true);
        try {
            const lista = await obtenerComunasPorRegion(reg.id);
            setComunas(lista);
        } catch {
            setComunas([]);
            setError('No se pudieron cargar las comunas de esta región.');
        } finally {
            setCargandoComunas(false);
        }
    };

    const manejarGuardar = async () => {
        if (!calleNumero.trim()) {
            setError('Ingresa la calle y número.');
            return;
        }
        if (!regionSeleccionada) {
            setError('Selecciona una región.');
            return;
        }
        if (!comunaSeleccionada) {
            setError('Selecciona una ciudad o comuna.');
            return;
        }
        const cpNum = parseInt(codigoPostal.trim(), 10);
        if (isNaN(cpNum) || cpNum <= 0) {
            setError('Ingresa un código postal válido.');
            return;
        }

        setError('');
        setGuardando(true);

        const { calle, numero } = separarCalleYNumero(calleNumero);
        const payload = {
            calle,
            numero,
            departamento: null,
            comunaId: comunaSeleccionada.id,
            codigoPostal: cpNum,
        };

        try {
            if (esEdicion && id) {
                await actualizarDireccion(Number(id), payload);
            } else {
                await crearDireccion(payload);
            }
            router.back();
        } catch (e: any) {
            setError(e?.message ?? 'No se pudo guardar la dirección.');
        } finally {
            setGuardando(false);
        }
    };

    const listaModal = modalActivo === 'region' ? regiones : comunas;

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: colores.fondo }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <ScrollView
                contentContainerStyle={estilos.contenedor}
                showsVerticalScrollIndicator={false}
            >
                <Tarjeta>
                    <Campo
                        etiqueta="Nombre completo"
                        placeholder="Nombre y apellidos"
                        value={nombreCompleto}
                        onChangeText={setNombreCompleto}
                    />

                    <Campo
                        etiqueta="Teléfono"
                        placeholder="+56 9 1234 5678"
                        value={telefono}
                        onChangeText={setTelefono}
                        keyboardType="phone-pad"
                    />

                    <Campo
                        etiqueta="Dirección (calle y número)"
                        placeholder="Calle y número"
                        value={calleNumero}
                        onChangeText={setCalleNumero}
                    />

                    <View style={{ gap: 4 }}>
                        <Text style={estilos.etiqueta}>Región/Estado</Text>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => setModalActivo('region')}
                            style={estilos.selector}
                        >
                            {cargandoRegiones ? (
                                <ActivityIndicator size="small" color={colores.primario} />
                            ) : (
                                <Text
                                    style={{
                                        color: regionSeleccionada ? colores.texto : colores.textoSecundario,
                                        fontSize: 15,
                                    }}
                                >
                                    {regionSeleccionada ? regionSeleccionada.nombre : 'Región ▾'}
                                </Text>
                            )}
                        </Pressable>
                    </View>

                    <View style={{ gap: 4 }}>
                        <Text style={estilos.etiqueta}>Ciudad</Text>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                if (!regionSeleccionada) {
                                    setError('Primero selecciona una región.');
                                    return;
                                }
                                setError('');
                                setModalActivo('comuna');
                            }}
                            style={estilos.selector}
                        >
                            {cargandoComunas ? (
                                <ActivityIndicator size="small" color={colores.primario} />
                            ) : (
                                <Text
                                    style={{
                                        color: comunaSeleccionada ? colores.texto : colores.textoSecundario,
                                        fontSize: 15,
                                    }}
                                >
                                    {comunaSeleccionada ? comunaSeleccionada.nombre : 'Ciudad'}
                                </Text>
                            )}
                        </Pressable>
                    </View>

                    <Campo
                        etiqueta="Cód. postal"
                        placeholder="0000000"
                        value={codigoPostal}
                        onChangeText={setCodigoPostal}
                        keyboardType="numeric"
                    />

                    <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: predeterminada }}
                        onPress={() => setPredeterminada((v) => !v)}
                        style={estilos.filaCheckbox}
                    >
                        <View style={[estilos.cajaCheck, predeterminada && estilos.cajaCheckActiva]}>
                            {predeterminada && <Ionicons name="checkmark" size={14} color={colores.blanco} />}
                        </View>
                        <Text style={estilos.textoCheck}>Guardar como dirección predeterminada</Text>
                    </Pressable>

                    {error ? <Text style={estilos.error}>{error}</Text> : null}

                    <View style={{ gap: espacio.m, marginTop: espacio.s }}>
                        <Boton
                            texto={guardando ? 'Guardando...' : 'Guardar dirección'}
                            onPress={manejarGuardar}
                            deshabilitado={guardando}
                        />
                        <Boton texto="Cancelar" secundario onPress={() => router.back()} />
                    </View>
                </Tarjeta>
            </ScrollView>

            <HojaInferior visible={modalActivo !== null} onCerrar={() => setModalActivo(null)}>
                <View style={estilos.manilla} />
                <Text style={estilos.tituloModal}>
                    {modalActivo === 'region' ? 'Selecciona una región' : 'Selecciona una ciudad / comuna'}
                </Text>
                <ScrollView style={{ maxHeight: 340 }}>
                    {listaModal.map((opcion) => {
                        const activa =
                            modalActivo === 'region'
                                ? regionSeleccionada?.id === opcion.id
                                : comunaSeleccionada?.id === opcion.id;

                        return (
                            <Pressable
                                key={opcion.id}
                                onPress={() => {
                                    if (modalActivo === 'region') {
                                        seleccionarRegion(opcion);
                                    } else {
                                        setComunaSeleccionada(opcion);
                                        setModalActivo(null);
                                    }
                                }}
                                style={estilos.opcionLista}
                            >
                                <Text
                                    style={[
                                        estilos.textoOpcion,
                                        activa && { color: colores.primario, fontWeight: '700' },
                                    ]}
                                >
                                    {opcion.nombre}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            </HojaInferior>
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    contenedor: {
        padding: espacio.l,
        paddingBottom: 32,
    },
    etiqueta: {
        color: colores.texto,
    },
    selector: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: colores.borde,
        borderRadius: radio,
        paddingHorizontal: espacio.m,
        justifyContent: 'center',
    },
    filaCheckbox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 4,
    },
    cajaCheck: {
        width: 20,
        height: 20,
        borderRadius: 4,
        borderWidth: 1.5,
        borderColor: colores.textoSecundario,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cajaCheckActiva: {
        backgroundColor: colores.primario,
        borderColor: colores.primario,
    },
    textoCheck: {
        fontSize: 14,
        color: colores.texto,
    },
    error: {
        color: '#C62828',
        fontSize: 13,
    },
    manilla: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: colores.borde,
        alignSelf: 'center',
    },
    tituloModal: {
        fontSize: 18,
        fontWeight: '700',
        color: colores.texto,
    },
    opcionLista: {
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: colores.borde,
    },
    textoOpcion: {
        fontSize: 15,
        color: colores.texto,
    },
});
