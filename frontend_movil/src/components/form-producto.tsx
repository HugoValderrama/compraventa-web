import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, View } from 'react-native';
import { Btn, Campo, Pantalla, Selector, Tarj, aviso } from '@/components/lg';
import { API_URL, USAR_API, api, leerToken, expirarSesion } from '@/services/api';
import { guardarProducto, obtenerProducto, productosDemo, type Producto } from '@/services/vendedor';

const ENTREGAS = ['Envío y retiro en taller', 'Solo envío', 'Solo retiro en taller'];
const vacio = { nombre: '', categoria: '', sku: '', descripcion: '', precio: '', stock: '', talla: '', material: '', medidas: '', entrega: ENTREGAS[0], envio: '', dias: '2' };

async function subirFoto(uri: string): Promise<string> {
  const datos = new FormData();
  datos.append('archivo', new File(uri) as any);
  const res = await fetch(`${API_URL}/api/uploads/fotos`, { method: 'POST', headers: { Authorization: `Bearer ${await leerToken()}` }, body: datos });
  if (res.status === 401) await expirarSesion();
  const cuerpo = await res.json().catch(() => null);
  if (!res.ok) throw new Error(cuerpo?.detail ?? cuerpo?.error ?? cuerpo?.message ?? 'No se pudo subir la foto.');
  return cuerpo.url;
}

export function FormProducto({ id }: { id?: string }) {
  const [f, setF] = useState(vacio);
  const [fotos, setFotos] = useState<string[]>([]);
  const [original, setOriginal] = useState<Producto>();
  const [categorias, setCategorias] = useState<string[]>(['Otros']);
  const campo = (k: keyof typeof vacio) => ({ value: f[k], onChangeText: (v: string) => setF((a) => ({ ...a, [k]: v })) });

  useFocusEffect(useCallback(() => {
    setF(vacio); setFotos([]); setOriginal(undefined);
    if (USAR_API) api<any>('/api/categorias').then((r) => {
      const planas = (l: any[]): string[] => l.flatMap((c) => [c.nombre, ...planas(c.subcategorias ?? [])]);
      setCategorias(planas(r.data ?? r));
    }).catch(aviso);
    if (!id) return;
    const cargar = USAR_API ? obtenerProducto(id) : Promise.resolve(productosDemo.find((p) => p.id === Number(id))!);
    cargar.then((p) => {
      const v = p.variantes[0];
      const { envio } = p;
      setOriginal(p); setFotos(p.fotos);
      setF({
        nombre: p.nombre, categoria: p.categoria, descripcion: p.descripcion, precio: String(p.precio),
        sku: v?.sku ?? '', stock: String(v?.stock ?? 0), talla: v?.etiqueta ?? '',
        material: p.caracteristicas.Material ?? '', medidas: p.caracteristicas['Medidas y peso'] ?? '',
        entrega: ENTREGAS[envio.despacho ? (envio.retiroEnTaller ? 0 : 1) : 2],
        envio: String(envio.costoEnvio), dias: String(envio.diasPreparacion),
      });
    }).catch(aviso);
  }, [id]));

  const elegirFotos = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.7 });
    if (r.canceled) return;
    try {
      const nuevas = USAR_API ? await Promise.all(r.assets.map((a) => subirFoto(a.uri))) : r.assets.map((a) => a.uri);
      setFotos((a) => [...a, ...nuevas].slice(0, 5));
    } catch (e) { aviso(e); }
  };

  const guardar = async () => {
    const num = (t: string) => Number(t.replace(/\D/g, ''));
    if (!f.nombre.trim() || !f.categoria || !f.descripcion.trim() || !num(f.precio) || f.stock === '' || (USAR_API && !fotos.length)) return aviso('Completa los campos obligatorios (*).');
    const primera = { id: original?.variantes[0]?.id, etiqueta: f.talla, sku: f.sku.trim(), stock: num(f.stock) };
    const extra: Record<string, string> = { ...original?.caracteristicas, Material: f.material, 'Medidas y peso': f.medidas };
    try {
      if (USAR_API) await guardarProducto({
        nombre: f.nombre.trim(), categoria: f.categoria, descripcion: f.descripcion.trim(), precio: num(f.precio),
        tipoVariante: original?.tipoVariante ?? 'Tamaño', variantes: [primera, ...(original?.variantes.slice(1) ?? [])],
        fotos, caracteristicas: Object.fromEntries(Object.entries(extra).filter(([, v]) => v)),
        envio: { despacho: f.entrega !== ENTREGAS[2], retiroEnTaller: f.entrega !== ENTREGAS[1], costoEnvio: num(f.envio), diasPreparacion: num(f.dias) || 1 },
        restriccionEdad: original?.restriccionEdad ?? false, activo: true,
      }, original?.id);
      aviso(USAR_API ? 'Cambios guardados.' : 'Modo demo: no se guardó en el servidor.');
      router.navigate('/productos');
    } catch (e) { aviso(e); }
  };

  return (
    <Pantalla>
      <Tarj gap={12}>
        <Campo label="Nombre del producto *" maxLength={50} {...campo('nombre')} />
        <Selector label="Categoría *" valor={f.categoria} opciones={categorias} on={campo('categoria').onChangeText} />
        <Campo label="Código SKU" maxLength={30} {...campo('sku')} />
        <Campo label="Descripción *" multiline maxLength={100} style={{ paddingVertical: 14, textAlignVertical: 'top' }} {...campo('descripcion')} />
        <Campo label="Precio normal (CLP) *" keyboardType="number-pad" {...campo('precio')} />
        <Campo label="Stock disponible *" keyboardType="number-pad" {...campo('stock')} />
        <Selector label="Tamaño" valor={f.talla} opciones={['S (Pequeño)', 'M (Mediano)', 'L (Grande)']} on={campo('talla').onChangeText} />
        <Campo label="Material" {...campo('material')} />
        <Campo label="Medidas y peso" {...campo('medidas')} />
        <Btn tipo="borde" t={`Cambiar / agregar fotos (${fotos.length}/5)`} on={elegirFotos} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {fotos.map((u) => <Image key={u} source={{ uri: u }} style={{ width: 56, height: 56, borderRadius: 8 }} />)}
        </View>
        {fotos.length > 0 && <Btn tipo="texto" t="Quitar fotos" on={() => setFotos([])} />}
        <Selector label="Entrega *" valor={f.entrega} opciones={ENTREGAS} on={campo('entrega').onChangeText} />
        <Campo label="Envío (CLP)" keyboardType="number-pad" {...campo('envio')} />
        <Campo label="Preparación (días)" keyboardType="number-pad" {...campo('dias')} />
        <Btn t="Guardar y publicar" on={guardar} />
        <Btn tipo="borde" t="Cancelar" on={() => router.navigate('/productos')} />
      </Tarj>
    </Pantalla>
  );
}
