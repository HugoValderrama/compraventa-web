import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useAvisoLocal } from '@/components/aviso-ui';
import { Boton, Tarjeta } from '@/components/base';
import { FilaDato, LineaEstadoPedido, NumeroSeguimiento, PantallaCompra, SinCompra } from '@/components/detalle-ui';
import { EstadoPedidoChip } from '@/components/estados-ui';
import { colores, espacio, radio } from '@/constants/tema';
import { usarCompra } from '@/hooks/usar-compra';
import type { ItemPedido } from '@/types';
import { htmlBoleta } from '@/utils/boleta';
import { fechaCorta } from '@/utils/fecha-corta';
import { pesos } from '@/utils/formato';
import { resumenCompra, tieneSeguimiento } from '@/utils/resumen-compra';

export default function DetalleCompra() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { compra, cargando, error, reintentar } = usarCompra(Number(id));
  const { avisar, nodo } = useAvisoLocal();
  const [generando, setGenerando] = useState(false);

  const volver = () => router.navigate('/compras');

  if (!compra) {
    return (
      <PantallaCompra aviso={nodo}>
        <SinCompra cargando={cargando} error={error} onReintentar={reintentar} onVolver={volver} />
      </PantallaCompra>
    );
  }

  const r = resumenCompra(compra);
  const d = compra.despacho;
  const entregada = compra.estado === 'Entregado';

  const copiar = async (texto: string) => {
    try {
      await Clipboard.setStringAsync(texto);
      avisar('Copiado');
    } catch {
      avisar('No se pudo copiar');
    }
  };

  const descargarBoleta = async () => {
    if (generando) return;
    setGenerando(true);
    try {
      const html = htmlBoleta(compra);
      if (Platform.OS === 'web') {
        await Print.printAsync({ html }); // en el navegador no hay "compartir": se abre el diálogo de impresión
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no disponible');
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Boleta compra #${compra.id}` });
      }
      avisar('Descarga lista');
    } catch {
      avisar('No se pudo generar la boleta');
    } finally {
      setGenerando(false);
    }
  };

  const compartir = async () => {
  const lineas = compra.items.map((it) => `• ${it.nombre}${it.variante ? ` (${it.variante})` : ''} x${it.cantidad}`);
  const texto = [
    `Compra #${compra.id} en ${compra.tienda}`,
    fechaCorta(compra.fecha),
    ...lineas,
    `Total: ${pesos(r.total)}`,
    d.seguimiento ? `Seguimiento${d.empresa ? ` ${d.empresa}` : ''}: ${d.seguimiento}` : '',
  ].filter(Boolean).join('\n');
  try {
    await Share.share({ message: texto });
  } catch {
    await copiar(texto); // el navegador de escritorio no siempre permite compartir: se copia al portapapeles
  }
  };

  const verProducto = (it: ItemPedido) => router.navigate({ pathname: '/producto/[id]', params: { id: String(it.productoId) } });

  return (
    <PantallaCompra aviso={nodo}>
      <Tarjeta>
        <View style={e.cabecera}>
          <Text accessibilityRole="header" style={e.titulo}>{`Compra #${compra.id}`}</Text>
          <EstadoPedidoChip estado={compra.estado} />
        </View>
        <Text style={e.sub}>{`${fechaCorta(compra.fecha)} · Vendido por ${compra.tienda}`}</Text>
        <LineaEstadoPedido estado={compra.estado} />
        {tieneSeguimiento(compra) ? (
          <Boton texto="Ver seguimiento" onPress={() => router.navigate({ pathname: '/compras/[id]/seguimiento', params: { id: String(compra.id) } })} />
        ) : null}
      </Tarjeta>

      {compra.items.map((it) => (
        <Tarjeta key={`${it.productoId}-${it.variante ?? ''}`}>
          <View style={e.itemFila}>
            <View style={e.miniatura}>
              <Ionicons name="image-outline" size={28} color={colores.textoSecundario} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Pressable accessibilityRole="link" accessibilityLabel={`Ver producto ${it.nombre}`} onPress={() => verProducto(it)}>
                <Text style={e.itemNombre} numberOfLines={2}>{it.nombre}</Text>
              </Pressable>
              {it.variante ? <Text style={e.sub}>{it.variante}</Text> : null}
              <Text style={e.sub}>{`Cantidad: ${it.cantidad} · Unitario: ${pesos(it.precio)}`}</Text>
              <Text style={e.itemTotal}>{`Total: ${pesos(it.precio * it.cantidad)}`}</Text>
            </View>
          </View>
          {entregada ? <Boton texto="Calificar" secundario onPress={() => router.navigate('/resenas')} /> : null}
        </Tarjeta>
      ))}

      <Tarjeta>
        <Text accessibilityRole="header" style={e.seccion}>Entrega</Text>
        <FilaDato etiqueta="Tipo" valor={d.tipo === 'retiro' ? 'Retiro en taller' : 'Despacho a domicilio'} />
        {d.direccion ? <FilaDato etiqueta="Dirección" valor={d.direccion} /> : null}
        {d.empresa ? <FilaDato etiqueta="Transporte" valor={d.empresa} /> : null}
        {d.seguimiento ? <FilaDato etiqueta="N° de seguimiento" valor={<NumeroSeguimiento numero={d.seguimiento} onCopiar={copiar} />} /> : null}
        {d.fechaEstimada ? <FilaDato etiqueta="Entrega estimada" valor={fechaCorta(d.fechaEstimada)} /> : null}
      </Tarjeta>

      <Tarjeta>
        <Text accessibilityRole="header" style={e.seccion}>Resumen de compra</Text>
        <FilaDato etiqueta="Valor neto" valor={pesos(r.neto)} />
        <FilaDato etiqueta="IVA (19%)" valor={pesos(r.iva)} />
        {r.descuento > 0 ? <FilaDato etiqueta="Descuento" valor={`-${pesos(r.descuento)}`} /> : null}
        {r.rebaja - r.descuento > 1 ? <Text style={e.sub}>Incluye un descuento aplicado a la venta.</Text> : null}
        <FilaDato etiqueta="Envío" valor={pesos(r.envio)} />
        <FilaDato etiqueta="Medio de pago" valor={compra.medioPago ?? 'No informado'} />
        <View style={e.separador} />
        <FilaDato etiqueta="Total" valor={pesos(r.total)} destacado />
      </Tarjeta>

      <Boton texto={generando ? 'Generando boleta…' : 'Descargar boleta'} secundario deshabilitado={generando} onPress={descargarBoleta} />
      <Boton texto="Compartir" secundario onPress={compartir} />
      <Boton texto="Contactar al vendedor" secundario onPress={() => router.navigate('/(cliente)/mensajeria')} />
    </PantallaCompra>
  );
}

const e = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio.m },
  titulo: { fontSize: 20, fontWeight: '700', color: colores.texto },
  sub: { color: colores.textoSecundario, fontSize: 13 },
  itemFila: { flexDirection: 'row', gap: espacio.m },
  miniatura: { width: 68, height: 68, borderRadius: 8, backgroundColor: '#E3E6EA', alignItems: 'center', justifyContent: 'center' },
  itemNombre: { color: colores.texto, fontSize: 16, fontWeight: '700', minHeight: 24 },
  itemTotal: { color: colores.primario, fontSize: 16, fontWeight: '700', marginTop: 2 },
  seccion: { fontSize: 18, fontWeight: '700', color: colores.texto },
  separador: { height: 1, backgroundColor: colores.borde, borderRadius: radio },
});
