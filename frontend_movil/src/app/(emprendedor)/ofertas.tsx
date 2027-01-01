import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Text } from 'react-native';
import { Btn, C, Campo, Pantalla, Selector, Tarj, aviso, s, useDatos } from '@/components/lg';
import { CampoFecha, hoyIso } from '@/components/calendario';
import { USAR_API, api } from '@/services/api';
import { misProductos, pesos, productosDemo } from '@/services/vendedor';

type Oferta = { id: number; tipo: string; bienId: number; bienNombre: string; precioNormal: number; precioOferta: number; descuentoPorcentaje: number; fechaInicio: string; fechaFin: string; estadoOferta: string };
const demo = {
  productos: productosDemo,
  ofertas: [
    { id: 1, tipo: 'producto', bienId: 9, bienNombre: 'Florero Gres Silvestre · M', precioNormal: 24990, precioOferta: 19990, descuentoPorcentaje: 20, fechaInicio: '2026-10-10', fechaFin: '2026-10-20', estadoOferta: 'Activa' },
    { id: 2, tipo: 'producto', bienId: 8, bienNombre: 'Taza de gres natural', precioNormal: 15990, precioOferta: 13990, descuentoPorcentaje: 13, fechaInicio: '2026-10-21', fechaFin: '2026-10-25', estadoOferta: 'Programada' },
  ] as Oferta[],
};
const cargar = async () => {
  const [ofertas, productos] = await Promise.all([api<Oferta[]>('/api/me/ofertas'), misProductos()]);
  return { ofertas, productos };
};
const vista = (iso: string) => iso.split('-').reverse().join('/');
const vacio = { id: 0, bienId: 0, precio: '', inicio: '', fin: '' };

export default function Ofertas() {
  const { datos, recargar } = useDatos(cargar, demo);
  const [f, setF] = useState(vacio);
  const nav = useNavigation();
  useEffect(() => { nav.setOptions({ headerTitle: 'Ofertas temporales' }); }, [nav]);
  const hoy = hoyIso();
  const productos = datos?.productos.filter((p) => p.activo) ?? [];
  const editada = datos?.ofertas.find((o) => o.id === f.id);
  const normal = editada?.precioNormal ?? productos.find((p) => p.id === f.bienId)?.precio ?? 0;
  const precio = Number(f.precio.replace(/\D/g, ''));

  const enviar = async (ruta: string, metodo: 'POST' | 'PUT' | 'DELETE', cuerpo?: unknown) => {
    if (!USAR_API) return aviso('Modo demo: no se guardó en el servidor.');
    try { await api(ruta, { metodo, cuerpo }); setF(vacio); recargar(); } catch (e) { aviso(e); }
  };
  const guardar = () => {
    const bienId = editada?.bienId ?? f.bienId;
    if (!bienId || !precio || !f.inicio || !f.fin) return aviso('Completa los campos obligatorios (*).');
    if (f.inicio < hoy) return aviso('La fecha de inicio no puede ser anterior al día de hoy.');
    if (f.fin < f.inicio) return aviso('La fecha de término no puede ser anterior a la fecha de inicio.');
    if (normal && precio >= normal) return aviso('El precio de oferta debe ser menor al precio normal.');
    enviar(f.id ? `/api/ofertas/${f.id}` : '/api/ofertas', f.id ? 'PUT' : 'POST', { tipo: editada?.tipo ?? 'producto', bienId, precioOferta: precio, fechaInicio: f.inicio, fechaFin: f.fin });
  };
  const finalizar = (o: Oferta) => {
    const texto = `Se restablecerá el precio normal de ${o.bienNombre}.`;
    const confirmar = () => enviar(`/api/ofertas/${o.id}`, 'DELETE');
    if (Platform.OS === 'web') {
      if (window.confirm(texto)) confirmar();
      return;
    }
    Alert.alert('Finalizar oferta', texto, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Finalizar', style: 'destructive', onPress: confirmar },
    ]);
  };

  return (
    <Pantalla>
      {datos?.ofertas.map((o) => (
        <Tarj key={`${o.id}-${o.bienId}`}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: o.estadoOferta === 'Activa' || o.estadoOferta === 'Programada' ? C.verde : C.gris }}>● {o.estadoOferta} · −{o.descuentoPorcentaje}%</Text>
          <Text style={s.nombre}>{o.bienNombre}</Text>
          <Text style={{ fontSize: 18, fontWeight: '700', color: C.azul }}>{pesos(o.precioNormal)} → {pesos(o.precioOferta)}</Text>
          <Text style={s.detalle}>{vista(o.fechaInicio)} al {vista(o.fechaFin)}</Text>
          {o.estadoOferta === 'Activa' && <Btn tipo="borde" t="Finalizar oferta" on={() => finalizar(o)} />}
          {o.estadoOferta === 'Programada' && <Btn tipo="borde" t="Editar programación" on={() => setF({ id: o.id, bienId: o.bienId, precio: String(o.precioOferta), inicio: o.fechaInicio.slice(0, 10), fin: o.fechaFin.slice(0, 10) })} />}
        </Tarj>
      ))}
      <Tarj gap={12}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: C.texto }}>{f.id ? 'Editar programación' : 'Crear oferta'}</Text>
        <Selector label="Producto *" valor={editada?.bienNombre ?? productos.find((p) => p.id === f.bienId)?.nombre ?? ''} opciones={f.id ? [] : productos.map((p) => p.nombre)}
          on={(n) => setF({ ...f, bienId: productos.find((p) => p.nombre === n)!.id })} />
        <Campo label="Precio normal" editable={false} value={normal ? pesos(normal) : ''} />
        <Campo label="Precio oferta (CLP) *" keyboardType="number-pad" value={f.precio} onChangeText={(v) => setF({ ...f, precio: v })} />
        <CampoFecha label="Inicio *" hora="00:00" valor={f.inicio} minimo={hoy} error="La fecha de inicio no puede ser anterior al día de hoy."
          on={(v) => setF((a) => ({ ...a, inicio: v, fin: a.fin && a.fin < v ? '' : a.fin }))} />
        <CampoFecha label="Fin *" hora="23:59" valor={f.fin} minimo={f.inicio > hoy ? f.inicio : hoy} error="La fecha de término no puede ser anterior a la fecha de inicio ni a hoy."
          on={(v) => setF((a) => ({ ...a, fin: v }))} />
        <Text style={s.detalle}>Descuento: {normal && precio && precio < normal ? Math.round((1 - precio / normal) * 100) : 0}%. Al finalizar se restablece el precio normal. No se acumula.</Text>
        <Btn t={f.id ? 'Guardar programación' : 'Programar oferta'} on={guardar} />
        {f.id > 0 && <Btn tipo="borde" t="Cancelar" on={() => setF(vacio)} />}
      </Tarj>
    </Pantalla>
  );
}
