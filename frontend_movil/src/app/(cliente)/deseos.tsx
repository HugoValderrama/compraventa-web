import { Btn, Fila, Pantalla, Tarj, aviso, useDatos } from '@/components/lg';
import { Text, type ImageSourcePropType } from 'react-native';
import { useApp } from '@/context/app';
import { USAR_API, api } from '@/services/api';
import { obtenerProducto, pesos } from '@/services/vendedor';

type Deseo = { id: string; idBien: number; tipo: 'producto' | 'servicio'; nombre: string; detalle: string; precio: number | null; stock: number | null; foto?: ImageSourcePropType };
const demo: Deseo[] = [
  { id: 'producto-1', idBien: 1, tipo: 'producto', nombre: 'Florero Gres Silvestre', detalle: 'Taller Tierra · Oferta -20% · Envío $3.000', precio: 19990, stock: 5, foto: require('../../../assets/demo/deseo1.jpg') },
  { id: 'producto-2', idBien: 2, tipo: 'producto', nombre: 'Miel de ulmo 500 g', detalle: 'Colmenares del Lago · Envío $3.000', precio: 6990, stock: 10, foto: require('../../../assets/demo/deseo2.jpg') },
];

async function cargar(): Promise<Deseo[]> {
  const lista = await api<any[]>('/api/deseos');
  return Promise.all(lista.map(async (d) => {
    // La lista solo trae precio si hay oferta: el precio normal y el envío salen del detalle.
    const p = d.tipo === 'producto' ? await obtenerProducto(d.idBien).catch(() => null) : null;
    const oferta = p?.oferta?.estadoOferta === 'Activa' ? p.oferta.precioOferta : null;
    const detalle = [d.vendedor, oferta && p ? `Oferta -${Math.round((1 - oferta / p.precio) * 100)}%` : '', p?.envio.despacho ? `Envío ${pesos(p.envio.costoEnvio)}` : ''].filter(Boolean).join(' · ');
    return { ...d, detalle, precio: oferta ?? p?.precio ?? d.precio, foto: d.imagen ? { uri: d.imagen } : undefined };
  }));
}

export default function ListaDeseos() {
  const { datos, setDatos } = useDatos(cargar, demo);
  const { setItems } = useApp();
  const agregar = (d: Deseo) => {
    if (d.tipo !== 'producto' || !d.precio || !d.stock) return aviso('Este elemento no se puede agregar al carrito.');
    setItems((items) => items.some((i) => i.id === d.idBien) ? items : [...items, { id: d.idBien, nombre: d.nombre, tienda: d.detalle.split(' · ')[0], precio: d.precio!, cantidad: 1, stock: d.stock! }]);
    aviso('Producto añadido al carrito.');
  };
  const eliminar = async (d: Deseo) => {
    try {
      if (USAR_API) await api(`/api/deseos/${d.tipo}s/${d.idBien}`, { metodo: 'DELETE' });
      setDatos((l) => l!.filter((x) => x.id !== d.id));
    } catch (e) { aviso(e); }
  };
  return (
    <Pantalla>
      {datos?.length === 0 && <Text style={{ color: '#fff' }}>Tu lista de deseos está vacía.</Text>}
      {datos?.map((d) => (
        <Tarj key={d.id} gap={10}>
          <Fila nombre={d.nombre} detalle={d.detalle} precio={d.precio ? pesos(d.precio) : 'Ver precio'} foto={d.foto} />
          <Btn t="Añadir al carrito" on={() => agregar(d)} />
          <Btn t="Eliminar" tipo="texto" on={() => eliminar(d)} />
        </Tarj>
      ))}
    </Pantalla>
  );
}
