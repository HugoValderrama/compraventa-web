import { USAR_API } from '@/services/api';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAvisoLocal } from '@/components/aviso-ui';
import { Boton, Tarjeta } from '@/components/base';
import { FilaDato, LineaEstadoPedido, PantallaCompra } from '@/components/detalle-ui';
import { HojaCancelacion, HojaDespacho, type DatosDespacho } from '@/components/despacho-ui';
import { EstadoPedidoChip } from '@/components/estados-ui';
import { SinPedido } from '@/components/pedidos-ui';
import { colores, espacio } from '@/constants/tema';
import { usarCambioEstado } from '@/hooks/usar-cambio-estado';
import { usarPedidoRecibido } from '@/hooks/usar-pedido-recibido';
import { requestOrderCancellation, updateOrderStatus } from '@/services/pedidos';
import { fechaCorta, fechaHoraCorta } from '@/utils/fecha-corta';
import { pesos } from '@/utils/formato';
import { siguienteEstado } from '@/utils/pedidos';
import { estaPagado, puedeCancelar, textoAccion } from '@/utils/pedidos-recibidos';
import { resumenCompra } from '@/utils/resumen-compra';

export default function DetallePedido() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { pedido, cargando, error, reintentar, reemplazar } = usarPedidoRecibido(Number(id));
  const { avisar, nodo } = useAvisoLocal(96); // sube el aviso para no quedar bajo la barra fija
  const cambio = usarCambioEstado({ avisar, onActualizado: reemplazar });
  const [editando, setEditando] = useState(false);
  const [cancelando, setCancelando] = useState(false);

  const volver = () => router.navigate('/(emprendedor)/pedidos');

  if (!pedido) {
    return (
      <PantallaCompra aviso={nodo}>
        <SinPedido cargando={cargando} error={error} onReintentar={reintentar} onVolver={volver} />
      </PantallaCompra>
    );
  }

  const d = pedido.despacho;
  const r = resumenCompra(pedido);
  const siguiente = siguienteEstado(pedido.estado);
  const despachado = pedido.estado === 'Enviado' || pedido.estado === 'Entregado';
  const editable = pedido.estado !== 'Entregado' && pedido.estado !== 'Cancelado';
  const nombreCorto = pedido.cliente.split(' ')[0];

  const mensajeDespacho = () => {
    if (pedido.estado === 'Cancelado') return 'Este pedido fue cancelado.';
    if (pedido.estado === 'Entregado') return 'Pedido entregado.';
    if (despachado) return `Pedido enviado${d.ultimaActualizacion ? ` · ${fechaHoraCorta(d.ultimaActualizacion)}` : ''}. El cliente ya puede ver el seguimiento.`;
    if (d.tipo === 'retiro') return 'El cliente retira el pedido en el taller. Avísale cuando esté listo.';
    return d.fechaEstimada
      ? `Despacha antes del ${fechaCorta(d.fechaEstimada)}. El cliente recibirá el seguimiento automáticamente.`
      : 'Despacha lo antes posible. El cliente recibirá el seguimiento automáticamente.';
  };

  // TODO: servicio propio para guardar datos de despacho (PATCH /api/orders/:id/shipping); por ahora se usa updateOrderStatus con el mismo estado.
  const guardarDespacho = async (datos: DatosDespacho) => {
    const nuevo = await updateOrderStatus(pedido.id, pedido.estado, { ...d, ...datos });
    reemplazar(nuevo);
    setEditando(false);
    avisar('Datos de despacho guardados');
  };

  const enviarCancelacion = async (motivo: string) => {
    const nuevo = await requestOrderCancellation(pedido.id, motivo); // POST /api/orders/:id/cancel-request
    reemplazar(nuevo);
    setCancelando(false);
    avisar('Solicitud enviada');
  };

  return (
    <View style={e.pantalla}>
      <ScrollView contentContainerStyle={e.contenido} keyboardShouldPersistTaps="handled">
        <Tarjeta>
          <View style={e.cabecera}>
            <Text accessibilityRole="header" style={e.titulo}>{`Pedido #${pedido.id}`}</Text>
            <EstadoPedidoChip estado={pedido.estado} />
          </View>
          <Text style={e.sub}>{`${fechaHoraCorta(pedido.fecha)} · ${estaPagado(pedido) ? 'Pagado' : 'Pago pendiente'}`}</Text>
          <LineaEstadoPedido estado={pedido.estado} />
        </Tarjeta>

        <Tarjeta>
          <Text accessibilityRole="header" style={e.seccion}>Cliente</Text>
          <Text style={e.cliente}>{pedido.cliente}</Text>
          {pedido.telefonoCliente ? <Text style={e.sub}>{pedido.telefonoCliente}</Text> : null}
          <Boton texto={`Contactar a ${nombreCorto}`} secundario onPress={() => router.navigate('/(emprendedor)/mensajeria')} />
        </Tarjeta>

        <Tarjeta>
          <Text accessibilityRole="header" style={e.seccion}>Productos</Text>
          {pedido.items.map((it) => (
            <View key={`${it.productoId}-${it.variante ?? ''}`} style={e.item}>
              <View style={e.miniatura}>
                <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={e.itemNombre}>{it.nombre}</Text>
                {it.variante || it.sku ? <Text style={e.sub}>{[it.variante, it.sku ? `SKU ${it.sku}` : ''].filter(Boolean).join(' · ')}</Text> : null}
                <Text style={e.sub}>{`${it.cantidad} ${it.cantidad === 1 ? 'unidad' : 'unidades'} · Unitario ${pesos(it.precio)}`}</Text>
                <Text style={e.itemTotal}>{`Subtotal ${pesos(it.precio * it.cantidad)}`}</Text>
              </View>
            </View>
          ))}
          <View style={e.linea} />
          <FilaDato etiqueta="Subtotal" valor={pesos(r.subtotal)} />
          {r.rebaja > 1 ? <FilaDato etiqueta="Descuento" valor={`-${pesos(r.rebaja)}`} /> : null}
          <FilaDato etiqueta="Envío" valor={pesos(r.envio)} />
          <FilaDato etiqueta="Total" valor={pesos(r.total)} destacado />
          <Text style={e.sub}>{estaPagado(pedido) ? `Pago confirmado · ${pedido.medioPago ?? 'Medio no informado'} · Comprobante #P${pedido.id}` : 'Pago pendiente'}</Text>
        </Tarjeta>

        <Tarjeta>
          <Text accessibilityRole="header" style={e.seccion}>Preparar y despachar</Text>
          <Text style={e.sub}>{mensajeDespacho()}</Text>
          <FilaDato etiqueta="Tipo" valor={d.tipo === 'retiro' ? 'Retiro en taller' : 'Despacho a domicilio'} />
          {d.direccion ? <FilaDato etiqueta={d.tipo === 'retiro' ? 'Lugar' : 'Dirección'} valor={d.direccion} /> : null}
          {pedido.notaCliente ? <FilaDato etiqueta="Nota del cliente" valor={`“${pedido.notaCliente}”`} /> : null}
          {d.tipo === 'despacho' ? (
            <>
              <FilaDato etiqueta="Transportista" valor={d.empresa ?? 'Pendiente'} />
              <FilaDato etiqueta="N° de seguimiento" valor={d.seguimiento ?? 'Pendiente'} />
            </>
          ) : null}
          <FilaDato etiqueta="Entrega estimada" valor={d.fechaEstimada ? fechaCorta(d.fechaEstimada) : '—'} />
          {editable ? <Boton texto="Editar datos de despacho" secundario onPress={() => setEditando(true)} /> : null}

          {(!USAR_API && puedeCancelar(pedido)) || pedido.cancelacionSolicitada ? <View style={e.linea} /> : null}
          {pedido.cancelacionSolicitada ? (
            <Text style={{ fontWeight: '700', color: colores.texto }}>Cancelación solicitada</Text>
          ) : !USAR_API && puedeCancelar(pedido) ? (
            <>
              <Text style={e.sub}>¿Hay un problema con la compra?</Text>
              <Pressable accessibilityRole="button" onPress={() => setCancelando(true)} style={e.enlace}>
                <Text style={e.enlaceTexto}>Solicitar cancelación del pedido</Text>
              </Pressable>
            </>
          ) : null}
        </Tarjeta>
      </ScrollView>

      {siguiente ? (
        <View style={e.barra}>
          <Boton texto={textoAccion(siguiente)} deshabilitado={cambio.ocupado} onPress={() => cambio.pedirCambio(pedido)} />
        </View>
      ) : null}

      {nodo}
      {cambio.nodos}
      {editando ? <HojaDespacho modo="editar" pedido={pedido} onCerrar={() => setEditando(false)} onGuardar={guardarDespacho} /> : null}
      {cancelando ? <HojaCancelacion pedidoId={pedido.id} onCerrar={() => setCancelando(false)} onEnviar={enviarCancelacion} /> : null}
    </View>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: espacio.l, gap: espacio.m },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio.m },
  titulo: { fontSize: 20, fontWeight: '700', color: colores.texto },
  seccion: { fontSize: 18, fontWeight: '700', color: colores.texto },
  cliente: { fontSize: 16, fontWeight: '600', color: colores.texto },
  sub: { color: colores.textoSecundario, fontSize: 13 },
  item: { flexDirection: 'row', gap: espacio.m },
  miniatura: { width: 68, height: 68, borderRadius: 8, backgroundColor: '#E3E6EA', alignItems: 'center', justifyContent: 'center' },
  itemNombre: { color: colores.texto, fontSize: 16, fontWeight: '700' },
  itemTotal: { color: colores.primario, fontSize: 15, fontWeight: '700', marginTop: 2 },
  linea: { height: 1, backgroundColor: colores.borde },
  enlace: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  enlaceTexto: { color: colores.primario, fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  barra: { backgroundColor: colores.blanco, padding: espacio.m, borderTopWidth: 1, borderTopColor: colores.borde },
});
