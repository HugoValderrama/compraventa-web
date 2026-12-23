import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { Btn, C, Campo, Pantalla, Selector, Tarj, aviso, s, useDatos } from '@/components/lg';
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
const iso = (t: string) => t.trim().split('/').reverse().join('-');
const vacio = { id: 0, bienId: 0, precio: '', inicio: '', fin: '' };

export default function Ofertas() {
  const { datos, recargar } = useDatos(cargar, demo);
  const [f, setF] = useState(vacio);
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
    enviar(f.id ? `/api/ofertas/${f.id}` : '/api/ofertas', f.id ? 'PUT' : 'POST', { tipo: editada?.tipo ?? 'producto', bienId, precioOferta: precio, fechaInicio: iso(f.inicio), fechaFin: iso(f.fin) });
  };
  const finalizar = (o: Oferta) => Alert.alert('Finalizar oferta', `Se restablecerá el precio normal de ${o.bienNombre}.`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Finalizar', style: 'destructive', onPress: () => enviar(`/api/ofertas/${o.id}`, 'DELETE') },
  ]);

  return (
    <Pantalla>
      {datos?.ofertas.map((o) => (
        <Tarj key={`${o.id}-${o.bienId}`}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: o.estadoOferta === 'Activa' || o.estadoOferta === 'Programada' ? C.verde : C.gris }}>● {o.estadoOferta} · −{o.descuentoPorcentaje}%</Text>
          <Text style={s.nombre}>{o.bienNombre}</Text>
          <Text style={{ fontSize: 18, fontWeight: '700', color: C.azul }}>{pesos(o.precioNormal)} → {pesos(o.precioOferta)}</Text>
          <Text style={s.detalle}>{vista(o.fechaInicio)} al {vista(o.fechaFin)}</Text>
          {o.estadoOferta === 'Activa' && <Btn tipo="borde" t="Finalizar oferta" on={() => finalizar(o)} />}
          {o.estadoOferta === 'Programada' && <Btn tipo="borde" t="Editar programación" on={() => setF({ id: o.id, bienId: o.bienId, precio: String(o.precioOferta), inicio: vista(o.fechaInicio), fin: vista(o.fechaFin) })} />}
        </Tarj>
      ))}
      <Tarj gap={12}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: C.texto }}>{f.id ? 'Editar programación' : 'Crear oferta'}</Text>
        <Selector label="Producto *" valor={editada?.bienNombre ?? productos.find((p) => p.id === f.bienId)?.nombre ?? ''} opciones={f.id ? [] : productos.map((p) => p.nombre)}
          on={(n) => setF({ ...f, bienId: productos.find((p) => p.nombre === n)!.id })} />
        <Campo label="Precio normal" editable={false} value={normal ? pesos(normal) : ''} />
        <Campo label="Precio oferta (CLP) *" keyboardType="number-pad" value={f.precio} onChangeText={(v) => setF({ ...f, precio: v })} />
        <Campo label="Inicio *" placeholder="dd/mm/aaaa" value={f.inicio} onChangeText={(v) => setF({ ...f, inicio: v })} />
        <Campo label="Fin *" placeholder="dd/mm/aaaa" value={f.fin} onChangeText={(v) => setF({ ...f, fin: v })} />
        <Text style={s.detalle}>Descuento: {normal && precio && precio < normal ? Math.round((1 - precio / normal) * 100) : 0}%. Al finalizar se restablece el precio normal. No se acumula.</Text>
        <Btn t={f.id ? 'Guardar programación' : 'Programar oferta'} on={guardar} />
        {f.id > 0 && <Btn tipo="borde" t="Cancelar" on={() => setF(vacio)} />}
      </Tarj>
    </Pantalla>
  );
}
