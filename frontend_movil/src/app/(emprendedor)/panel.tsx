import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useNavigation, type Href } from 'expo-router';
import { useCallback, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boton, HojaInferior, Tarjeta } from '@/components/base';
import { colores, espacio } from '@/constants/tema';
import { useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import {
  formatearPesos,
  nombreMesActual,
  obtenerResumenEmprendedor,
  type ResumenPanelEmprendedor,
} from '@/services/panel-emprendedor';

type FilaAcceso = {
  titulo: string;
  ruta: Href;
};

export default function PanelEmprendedor() {
  const { usuario, listo } = useApp();
  const navigation = useNavigation();

  const [resumen, setResumen] = useState<ResumenPanelEmprendedor>({
    nombreTienda: usuario?.nombre ?? 'Mi tienda',
    ventasMesMonto: 0,
    ventasMesCantidad: 0,
    porPreparar: 0,
    cotizacionesNuevas: 0,
    calificacionPromedio: null,
    calificacionTotal: 0,
    preguntasPendientes: 0,
    mensajesSinLeer: 0,
  });
  const [cargando, setCargando] = useState(false);
  const [modalCrearVisible, setModalCrearVisible] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: resumen.nombreTienda,
    });
  }, [navigation, resumen.nombreTienda]);

  useFocusEffect(
      useCallback(() => {
        if (!usuario) return;
        if (!USAR_API) {
          setResumen((prev) => ({ ...prev, nombreTienda: usuario.nombre }));
          return;
        }

        let activo = true;
        setCargando(true);

        obtenerResumenEmprendedor(usuario.nombre)
            .then((datos) => {
              if (activo) setResumen(datos);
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

  const accesos: FilaAcceso[] = [
    { titulo: 'Pedidos recibidos', ruta: '/(emprendedor)/pedidos' as Href },
    { titulo: 'Mis ventas', ruta: '/(emprendedor)/pedidos' as Href },
    { titulo: 'Mis productos', ruta: '/(emprendedor)/productos' as Href },
    { titulo: 'Mis servicios', ruta: '/(emprendedor)/servicios' as Href },
    { titulo: 'Inventario / Stock', ruta: '/(emprendedor)/inventario' as Href },
    { titulo: 'Ofertas temporales', ruta: '/(emprendedor)/ofertas' as Href },
    { titulo: 'Cotizaciones recibidas', ruta: '/(emprendedor)/cotizaciones-recibidas' as Href },
    {
      titulo:
          resumen.preguntasPendientes > 0
              ? `Preguntas pendientes (${resumen.preguntasPendientes})`
              : 'Preguntas pendientes',
      ruta: '/(emprendedor)/preguntas-pendientes' as Href,
    },
    {
      titulo:
          resumen.mensajesSinLeer > 0
              ? `Mensajería · ${resumen.mensajesSinLeer} sin leer`
              : 'Mensajería',
      ruta: '/(emprendedor)/mensajeria' as Href,
    },
    { titulo: 'Mis calificaciones', ruta: '/(emprendedor)/calificaciones' as Href },
    { titulo: 'Reportes de mi negocio', ruta: '/(emprendedor)/reportes' as Href },
  ];

  const calificacionTexto =
      resumen.calificacionPromedio !== null
          ? `${resumen.calificacionPromedio.toFixed(1).replace('.', ',')} / 5`
          : '— / 5';

  return (
      <ScrollView
          style={{ flex: 1, backgroundColor: colores.fondo }}
          contentContainerStyle={estilos.contenedor}
          showsVerticalScrollIndicator={false}
      >
        {cargando && (
            <ActivityIndicator
                size="small"
                color={colores.blanco}
                style={{ alignSelf: 'flex-end', marginBottom: -4 }}
            />
        )}

        {/* Cuadrícula 2x2 de KPIs */}
        <View style={estilos.filaKpi}>
          <View style={estilos.tarjetaKpi}>
            <Text style={estilos.kpiEtiqueta}>Ventas de {nombreMesActual()}</Text>
            <Text style={estilos.kpiValor}>{formatearPesos(resumen.ventasMesMonto)}</Text>
            <Text style={estilos.kpiSub}>
              {resumen.ventasMesCantidad}{' '}
              {resumen.ventasMesCantidad === 1 ? 'pedido pagado' : 'pedidos pagados'}
            </Text>
          </View>

          <View style={estilos.tarjetaKpi}>
            <Text style={estilos.kpiEtiqueta}>Por preparar</Text>
            <Text style={estilos.kpiValor}>
              {resumen.porPreparar} {resumen.porPreparar === 1 ? 'pedido' : 'pedidos'}
            </Text>
            <Text style={estilos.kpiSub}>Revisa tus entregas</Text>
          </View>
        </View>

        <View style={estilos.filaKpi}>
          <View style={estilos.tarjetaKpi}>
            <Text style={estilos.kpiEtiqueta}>Cotizaciones nuevas</Text>
            <Text style={estilos.kpiValor}>
              {resumen.cotizacionesNuevas}{' '}
              {resumen.cotizacionesNuevas === 1 ? 'solicitud' : 'solicitudes'}
            </Text>
            <Text style={estilos.kpiSub}>Sin responder</Text>
          </View>

          <View style={estilos.tarjetaKpi}>
            <Text style={estilos.kpiEtiqueta}>Calificación</Text>
            <Text style={estilos.kpiValor}>{calificacionTexto}</Text>
            <Text style={estilos.kpiSub}>
              {resumen.calificacionTotal}{' '}
              {resumen.calificacionTotal === 1 ? 'opinión' : 'opiniones'}
            </Text>
          </View>
        </View>

        {/* Botón principal + Crear publicación */}
        <Boton texto="+  Crear publicación" onPress={() => setModalCrearVisible(true)} />

        {/* Tarjeta blanca con los 11 accesos directos */}
        <Tarjeta>
          {accesos.map((item) => (
              <Pressable
                  key={item.titulo}
                  accessibilityRole="button"
                  onPress={() => router.push(item.ruta)}
                  style={({ pressed }) => [estilos.filaAcceso, pressed && { opacity: 0.6 }]}
              >
                <Text style={estilos.textoAcceso}>{item.titulo}</Text>
                <Ionicons name="chevron-forward" size={18} color={colores.primario} />
              </Pressable>
          ))}
        </Tarjeta>

        {/* Modal flotante al tocar "+ Crear publicación" */}
        <HojaInferior
            visible={modalCrearVisible}
            onCerrar={() => setModalCrearVisible(false)}
        >
          <View style={estilos.manilla} />
          <Text style={estilos.tituloModal}>¿Qué deseas publicar?</Text>

          <View style={{ gap: espacio.m, marginTop: espacio.s }}>
            <Boton
                texto="Nuevo producto"
                onPress={() => {
                  setModalCrearVisible(false);
                  router.push('/(emprendedor)/productos/nuevo' as Href);
                }}
            />
            <Boton
                texto="Nuevo servicio"
                secundario
                onPress={() => {
                  setModalCrearVisible(false);
                  router.push('/(emprendedor)/servicios/nuevo' as Href);
                }}
            />
          </View>
        </HojaInferior>
      </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    padding: espacio.l,
    gap: espacio.m,
    paddingBottom: 32,
  },
  filaKpi: {
    flexDirection: 'row',
    gap: espacio.m,
  },
  tarjetaKpi: {
    flex: 1,
    backgroundColor: colores.blanco,
    borderRadius: 16,
    padding: espacio.l,
    gap: 4,
  },
  kpiEtiqueta: {
    fontSize: 13,
    color: colores.textoSecundario,
  },
  kpiValor: {
    fontSize: 22,
    fontWeight: '700',
    color: colores.texto,
    marginVertical: 2,
  },
  kpiSub: {
    fontSize: 12,
    color: colores.textoSecundario,
  },
  filaAcceso: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  textoAcceso: {
    fontSize: 16,
    color: colores.texto,
  },
  manilla: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colores.borde,
    alignSelf: 'center',
  },
  tituloModal: {
    fontSize: 19,
    fontWeight: '700',
    color: colores.texto,
  },
});
