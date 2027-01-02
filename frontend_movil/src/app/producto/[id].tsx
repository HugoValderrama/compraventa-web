import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { colores } from '@/constants/tema';
import { Boton, Tarjeta } from '@/components/base';
import { useApp } from '@/context/app';
import { USAR_API } from '@/services/api';
import { agregarAlCarrito as agregarEnApi } from '@/services/carrito';

import {
  obtenerProducto,
  obtenerRelacionados,
  obtenerPreguntas,
  obtenerResenas,
  crearPregunta,
  cambiarDeseo,
  estaEnDeseos,
  eliminarProducto,
  precioVigente,
  formatoPrecio,
  stockTotal,
  STOCK_BAJO,
  MAXIMO_PREGUNTA,
  type Producto,
  type Pregunta,
  type Resena,
} from '@/services/productos';

type Pestana =
  | 'Especificaciones'
  | 'Descripción'
  | 'Preguntas'
  | 'Reseñas';

const PESTANAS: Pestana[] = [
  'Especificaciones',
  'Descripción',
  'Preguntas',
  'Reseñas',
];

export default function Pantalla() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id ?? '');

  const { usuario, modo, items, setItems } = useApp();

  const [producto, setProducto] = useState<Producto | null>(null);
  const [relacionados, setRelacionados] = useState<Producto[]>([]);
  const [errorRelacionados, setErrorRelacionados] = useState('');
  const [preguntas, setPreguntas] = useState<Pregunta[]>([]);
  const [resenas, setResenas] = useState<Resena[]>([]);
  const [promedio, setPromedio] = useState<number | null>(null);
  const [totalResenas, setTotalResenas] = useState(0);
  const [totalPaginasResenas, setTotalPaginasResenas] = useState(0);
  const [paginaResenas, setPaginaResenas] = useState(1);
  const [errorResenas, setErrorResenas] = useState('');
  const [cargandoResenas, setCargandoResenas] = useState(false);
  const [intentoResenas, setIntentoResenas] = useState(0);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const [varianteId, setVarianteId] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [fotoActual, setFotoActual] = useState(0);
  const [errorFoto, setErrorFoto] = useState(false);
  const [favorito, setFavorito] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  const [pestana, setPestana] =
    useState<Pestana>('Especificaciones');

  const [textoPregunta, setTextoPregunta] = useState('');
  const [errorPreguntas, setErrorPreguntas] = useState('');
  const [mensajePregunta, setMensajePregunta] = useState('');
  const [recarga, setRecarga] = useState(0);

  // =====================================
  // CARGAR PRODUCTO
  // =====================================

  useEffect(() => {
    let vigente = true;

    async function cargar() {
      setCargando(true);
      setError('');
      setAviso('');
      setProducto(null);
      setRelacionados([]);
      setErrorRelacionados('');
      setPreguntas([]);
      setErrorPreguntas('');
      setMensajePregunta('');
      setResenas([]);
      setPromedio(null);
      setTotalResenas(0);
      setTotalPaginasResenas(0);
      setPaginaResenas(1);
      setErrorResenas('');
      setCantidad(1);
      setFotoActual(0);
      setErrorFoto(false);
      setVarianteId('');
      setConfirmarEliminar(false);
      setTextoPregunta('');
      setPestana('Especificaciones');

      try {
        const p = await obtenerProducto(id);

        if (!vigente) return;

        if (!p) {
          setError('Producto no encontrado.');
          return;
        }

        const propio =
          usuario &&
          p.emprendedorId !== null &&
          String(p.emprendedorId) === String(usuario.id);

        if (!p.activo && !(propio && modo === 'emprendedor')) {
          setError('Este producto no está disponible.');
          return;
        }

        setProducto(p);
setFavorito(false);

if (!USAR_API || (usuario && modo === 'cliente')) {
  try {
    const guardado = await estaEnDeseos(id);
    setFavorito(guardado);
  } catch (error) {
    console.error('Error al consultar favoritos:', error);
  }
}
        if (p.variantes.length === 1) {
          setVarianteId(p.variantes[0].id);
        }

        const [rel, preg] = await Promise.allSettled([
          obtenerRelacionados(id),
          obtenerPreguntas(id),
        ]);

        if (!vigente) return;

        if (rel.status === 'fulfilled') {
  setRelacionados(rel.value);
} else {
  setErrorRelacionados(
    rel.reason instanceof Error
      ? rel.reason.message
      : 'No se pudieron cargar los productos relacionados.'
  );
}

        if (preg.status === 'fulfilled') {
          setPreguntas(preg.value);
        } else {
          setErrorPreguntas(preg.reason instanceof Error ? preg.reason.message : 'No se pudieron cargar las preguntas.');
        }

      } catch (e) {
        if (vigente) {
          setError(
            e instanceof Error
              ? e.message
              : 'No se pudo cargar el producto.'
          );
        }
      } finally {
        if (vigente) setCargando(false);
      }
    }

    cargar();

    return () => {
      vigente = false;
    };
  }, [id, usuario?.id, modo, recarga]);

  // =====================================
  // PERMISOS Y DATOS
  // =====================================

  const propio =
    !!usuario &&
    !!producto &&
    producto.emprendedorId !== null &&
    String(producto.emprendedorId) === String(usuario.id);

  const esDueno = propio && modo === 'emprendedor';

  const esCliente =
    !!usuario && modo === 'cliente' && !propio;

  const visitante = !usuario;

  const variante = producto?.variantes.find(
    (v) => v.id === varianteId
  );

  const total = producto ? stockTotal(producto) : 0;
  const stock = variante?.stock ?? total;

  const precio = producto
    ? precioVigente(producto)
    : { precio: 0, precioNormal: null, descuento: 0 };

  useEffect(() => {
    if (cargando || !producto || producto.id !== id) return;
    let vigente = true;
    setCargandoResenas(true);
    setErrorResenas('');
    obtenerResenas(id, paginaResenas)
      .then(datos => {
        if (!vigente) return;
        setResenas(datos.items);
        setPromedio(datos.promedio);
        setTotalResenas(datos.total);
        setTotalPaginasResenas(datos.totalPaginas);
      })
      .catch(err => {
        if (vigente) setErrorResenas(err instanceof Error ? err.message : 'No se pudieron cargar las reseñas.');
      })
      .finally(() => { if (vigente) setCargandoResenas(false); });
    return () => { vigente = false; };
  }, [id, producto, cargando, paginaResenas, intentoResenas]);

  // =====================================
  // AGREGAR AL CARRITO
  // =====================================

  async function agregarAlCarrito() {
    if (!producto) return;

    if (visitante) {
      router.push('/login');
      return;
    }

    if (!esCliente) return;

    if (!variante) {
      setAviso(`Selecciona ${producto.tipoVariante.toLowerCase()}.`);
      return;
    }

    if (cantidad < 1 || cantidad > variante.stock) {
      setAviso('No hay suficiente stock disponible.');
      return;
    }

    const productoId = Number(producto.id);

    if (!Number.isSafeInteger(productoId)) {
      setAviso('El identificador del producto no es válido.');
      return;
    }

    if (USAR_API) {
      if (ocupado) return;
      setOcupado(true);
      try {
        // Los ids "v1", "v2"… son de relleno: el producto no tiene variantes reales.
        const idVariante = /^\d+$/.test(variante.id) ? Number(variante.id) : undefined;
        await agregarEnApi(productoId, cantidad, idVariante);
        setAviso('Producto agregado al carrito correctamente.');
      } catch (e) {
        setAviso(e instanceof Error ? e.message : 'No se pudo agregar al carrito.');
      } finally {
        setOcupado(false);
      }
      return;
    }

    const existente = items.find(
      (item) => item.id === productoId
    );

    // El carrito actual no distingue variantes.
    if (existente && producto.variantes.length > 1) {
      setAviso(
        'Este producto ya está en el carrito. ' +
        'La gestión de variantes está pendiente de integración.'
      );
      return;
    }

    if (
      existente &&
      existente.cantidad + cantidad > variante.stock
    ) {
      setAviso('No puedes superar el stock disponible.');
      return;
    }

    setItems((anteriores) => {
      const item = anteriores.find(
        (i) => i.id === productoId
      );

      if (item) {
        return anteriores.map((i) =>
          i.id === productoId
            ? { ...i, cantidad: i.cantidad + cantidad }
            : i
        );
      }

      return [
        ...anteriores,
        {
          id: productoId,
          nombre: producto.nombre,
          tienda: producto.tienda?.nombre ?? 'Emprendedor',
          precio: precio.precio,
          cantidad,
          stock: variante.stock,
        },
      ];
    });

    setAviso('Producto agregado al carrito correctamente.');
  }

  // =====================================
  // LISTA DE DESEOS
  // =====================================

  async function manejarFavorito() {
    if (!producto || ocupado) return;

    if (visitante) {
      router.push('/login');
      return;
    }

    if (!esCliente) return;

    setOcupado(true);

    try {
      const resultado = await cambiarDeseo(producto.id);

      setFavorito(resultado);

      setAviso(
  resultado
    ? 'Producto agregado a la lista de deseos.'
    : 'Producto eliminado de la lista de deseos.'
);
    } catch (e) {
      setAviso(
        e instanceof Error
          ? e.message
          : 'No se pudo actualizar la lista de deseos.'
      );
    } finally {
      setOcupado(false);
    }
  }

  // =====================================
  // COMPARTIR PRODUCTO
  // =====================================

  async function compartirProducto() {
    if (!producto) return;

    const mensaje =
      `¡Mira este producto en Laguito Libre!\n\n` +
      `${producto.nombre}\n` +
      `Precio: ${formatoPrecio(precio.precio)}\n` +
      `${producto.descripcion}`;

    try {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function'
      ) {
        await navigator.share({
          title: producto.nombre,
          text: mensaje,
        });
      } else {
        await Share.share({
          message: mensaje,
        });
      }
    } catch {
      setAviso('No se pudo compartir el producto.');
    }
  }

  // =====================================
  // ENVIAR PREGUNTA
  // =====================================

  async function enviarPregunta() {
    if (!producto || !esCliente || ocupado) return;

    setMensajePregunta('');
    const texto = textoPregunta.trim();

    if (!texto || texto.length > MAXIMO_PREGUNTA) {
      setMensajePregunta(`Escribe una pregunta de 1 a ${MAXIMO_PREGUNTA} caracteres.`);
      return;
    }

    setOcupado(true);

    try {
      const nueva = await crearPregunta(
        producto.id,
        texto,
        usuario?.nombre ?? 'Usuario'
      );

      setPreguntas((anteriores) => [nueva, ...anteriores.filter((p) => p.id !== nueva.id)]);
      setTextoPregunta('');
      setMensajePregunta(USAR_API ? 'Tu pregunta fue enviada correctamente.' : 'Tu pregunta de demostración fue enviada.');
    } catch (e) {
      setMensajePregunta(
        e instanceof Error
          ? e.message
          : 'No se pudo enviar la pregunta.'
      );
    } finally {
      setOcupado(false);
    }
  }

  // =====================================
  // ELIMINAR PRODUCTO
  // =====================================

  async function confirmarEliminacion() {
    if (!producto || !esDueno || ocupado) return;

    setOcupado(true);

    try {
      await eliminarProducto(producto.id);

      setProducto(null);
      setConfirmarEliminar(false);
      setError('El producto fue eliminado correctamente.');
    } catch (e) {
      setAviso(
        e instanceof Error
          ? e.message
          : 'No se pudo eliminar el producto.'
      );
    } finally {
      setOcupado(false);
    }
  }

  // =====================================
  // INTERFAZ
  // =====================================

  return (
    <SafeAreaView style={e.contenedor}>

      {/* ENCABEZADO */}

      <View style={e.encabezado}>
        <Pressable
          accessibilityLabel="Volver"
          accessibilityRole="button"
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace('/')
          }
          style={e.iconoEncabezado}
        >
          <Ionicons
            name="arrow-back"
            size={25}
            color="#FFFFFF"
          />
        </Pressable>

        <Text style={e.tituloEncabezado}>
          Detalle de producto
        </Text>

        {producto && (
          <Pressable
            accessibilityLabel="Compartir producto"
            accessibilityRole="button"
            onPress={compartirProducto}
            style={e.iconoEncabezado}
          >
            <Ionicons
              name="share-social-outline"
              size={23}
              color="#FFFFFF"
            />
          </Pressable>
        )}

        {producto && (esCliente || visitante) && (
          <Pressable
            accessibilityLabel="Lista de deseos"
            accessibilityRole="button"
            onPress={manejarFavorito}
            style={e.iconoEncabezado}
          >
            <Ionicons
              name={favorito ? 'heart' : 'heart-outline'}
              size={23}
              color="#FFFFFF"
            />
          </Pressable>
        )}
      </View>

      {cargando ? (
        <View style={e.centrado}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={e.textoBlanco}>
            Cargando producto...
          </Text>
        </View>
      ) : error || !producto ? (
        <View style={e.contenido}>
          <Tarjeta>
            <Text style={e.titulo}>
              {error || 'Producto no encontrado.'}
            </Text>

            <Boton
              texto="Reintentar"
              onPress={() => setRecarga((n) => n + 1)}
            />

            <Boton
              texto="Volver"
              secundario
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace('/')
              }
            />
          </Tarjeta>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={e.contenido}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* TARJETA PRINCIPAL */}

          <Tarjeta>

            {/* GALERÍA */}

            <View style={e.galeria}>
              {producto.fotos.length > 0 && !errorFoto ? (
                <Image
                  source={{ uri: producto.fotos[fotoActual] }}
                  style={e.imagen}
                  resizeMode="contain"
                  onError={() => setErrorFoto(true)}
                  accessibilityLabel={producto.nombre}
                />
              ) : (
                <View style={e.sinImagen}>
                  <Ionicons
                    name="image-outline"
                    size={65}
                    color="#B5B5B5"
                  />

                  <Text style={e.textoSecundario}>
                    Sin imagen
                  </Text>
                </View>
              )}
            </View>

            {producto.fotos.length > 1 && (
              <View style={e.indicadores}>
                {producto.fotos.map((_, i) => (
                  <Pressable
                    key={i}
                    accessibilityLabel={`Fotografía ${i + 1}`}
                    onPress={() => {
                      setFotoActual(i);
                      setErrorFoto(false);
                    }}
                    style={[
                      e.punto,
                      fotoActual === i && e.puntoActivo,
                    ]}
                  />
                ))}
              </View>
            )}

            {/* INFORMACIÓN PRINCIPAL */}

            <Text style={e.categoria}>
              {producto.categoria.toUpperCase()}
            </Text>

            <Text style={e.titulo}>
              {producto.nombre}
            </Text>

            {producto.tienda && (
              <Text style={e.textoSecundario}>
                Por: {producto.tienda.nombre}
              </Text>
            )}

            {totalResenas > 0 && promedio !== null && (
              <Pressable
                style={e.fila}
                onPress={() => setPestana('Reseñas')}
              >
                <Ionicons
                  name="star"
                  size={19}
                  color="#F5B301"
                />

                <Text style={e.textoSecundario}>
                  {promedio.toFixed(1).replace('.', ',')}
                  {' '}({totalResenas} reseñas)
                </Text>
              </Pressable>
            )}

            {/* PRECIO */}

            <Text style={e.precio}>
              {formatoPrecio(precio.precio)}
            </Text>

            {precio.precioNormal !== null && (
              <View style={e.fila}>
                <Text style={e.precioAnterior}>
                  {formatoPrecio(precio.precioNormal)}
                </Text>

                <Text style={e.descuento}>
                  -{precio.descuento}%
                </Text>
              </View>
            )}

            {producto.restriccionEdad && (
              <Text style={e.advertencia}>
                Producto exclusivo para mayores de 18 años.
              </Text>
            )}

            {!producto.activo && (
              <Text style={e.advertencia}>
                Este producto está inactivo.
              </Text>
            )}

            {/* VARIANTES */}

            {producto.variantes.some((v) => v.etiqueta) && (
              <>
                <Text style={e.subtitulo}>
                  {producto.tipoVariante}
                </Text>

                <View style={e.variantes}>
                  {producto.variantes.map((v) => (
                    <Pressable
                      key={v.id}
                      disabled={v.stock === 0}
                      onPress={() => {
                        setVarianteId(v.id);
                        setCantidad(1);
                        setAviso('');
                      }}
                      style={[
                        e.variante,
                        varianteId === v.id &&
                          e.varianteActiva,
                        v.stock === 0 &&
                          e.varianteAgotada,
                      ]}
                    >
                      <Text
                        style={[
                          e.textoVariante,
                          varianteId === v.id &&
                            e.textoVarianteActivo,
                        ]}
                      >
                        {v.etiqueta || 'Única'}
                      </Text>

                      {v.stock === 0 && (
                        <Text style={e.agotado}>
                          Agotado
                        </Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            {/* STOCK */}

            <View style={e.fila}>
              <View
                style={[
                  e.puntoStock,
                  {
                    backgroundColor:
                      stock === 0
                        ? '#D32F2F'
                        : stock < STOCK_BAJO
                          ? '#E69A00'
                          : '#2E7D32',
                  },
                ]}
              />

              <Text
                style={{
                  color:
                    stock === 0
                      ? '#D32F2F'
                      : stock < STOCK_BAJO
                        ? '#B26A00'
                        : '#2E7D32',
                  fontWeight: '600',
                }}
              >
                {stock === 0
                  ? 'Sin stock'
                  : `${stock} unidades disponibles en stock`}
              </Text>
            </View>

            {/* SELECTOR DE CANTIDAD */}

            {(esCliente || visitante) && (
              <View style={e.filaCantidad}>
                <Text style={e.subtitulo}>
                  Cantidad
                </Text>

                <View style={e.selectorCantidad}>
                  <Pressable
                    accessibilityLabel="Disminuir cantidad"
                    disabled={cantidad <= 1}
                    onPress={() =>
                      setCantidad((c) => Math.max(1, c - 1))
                    }
                    style={e.botonCantidad}
                  >
                    <Ionicons
                      name="remove"
                      size={21}
                      color={
                        cantidad <= 1
                          ? '#B5B5B5'
                          : colores.primario
                      }
                    />
                  </Pressable>

                  <Text style={e.numeroCantidad}>
                    {cantidad}
                  </Text>

                  <Pressable
                    accessibilityLabel="Aumentar cantidad"
                    disabled={
                      !variante || cantidad >= variante.stock
                    }
                    onPress={() =>
                      setCantidad((c) =>
                        Math.min(variante?.stock ?? 1, c + 1)
                      )
                    }
                    style={e.botonCantidad}
                  >
                    <Ionicons
                      name="add"
                      size={21}
                      color={
                        !variante || cantidad >= variante.stock
                          ? '#B5B5B5'
                          : colores.primario
                      }
                    />
                  </Pressable>
                </View>
              </View>
            )}

            {/* ENTREGA */}

            <View style={e.entrega}>
              <View style={e.fila}>
                <Ionicons
                  name="cube-outline"
                  size={22}
                  color={colores.primario}
                />

                <Text style={e.subtitulo}>
                  Entrega
                </Text>
              </View>

              {producto.envio.despacho && (
                <Text style={e.texto}>
                  Despacho:{' '}
                  {producto.envio.costoEnvio === 0
                    ? 'Envío gratis'
                    : formatoPrecio(producto.envio.costoEnvio)}
                </Text>
              )}

              {producto.envio.retiroEnTaller && (
                <Text style={e.texto}>
                  Retiro disponible en taller
                </Text>
              )}

              {!producto.envio.despacho &&
                !producto.envio.retiroEnTaller && (
                  <Text style={e.textoSecundario}>
                    Sin información de entrega disponible.
                  </Text>
                )}

              <Text style={e.texto}>
                Preparación: {producto.envio.diasPreparacion}{' '}
                {producto.envio.diasPreparacion === 1
                  ? 'día'
                  : 'días'}
              </Text>
            </View>

            {/* ACCIONES DEL CLIENTE */}

            {esCliente && (
              <>
                <Boton
                  texto="Agregar al carrito"
                  onPress={agregarAlCarrito}
                  deshabilitado={stock === 0 || ocupado}
                />

                <Pressable
                  onPress={manejarFavorito}
                  disabled={ocupado}
                  style={e.botonDeseos}
                >
                  <Ionicons
                    name={favorito ? 'heart' : 'heart-outline'}
                    size={22}
                    color={colores.primario}
                  />

                  <Text style={e.textoBotonDeseos}>
                    {favorito
                      ? 'Quitar de favoritos'
                      : 'Lista de deseos'}
                  </Text>
                </Pressable>
              </>
            )}

            {/* ACCIONES DEL VISITANTE */}

            {visitante && (
              <Boton
                texto="Iniciar sesión para comprar"
                onPress={() => router.push('/login')}
              />
            )}

            {/* ACCIONES DEL PROPIETARIO */}

            {esDueno && (
              <>
                <Boton
                  texto="Editar producto"
                  secundario
                  onPress={() =>
                    setAviso(
                      'La ruta de edición está pendiente de integración.'
                    )
                  }
                />

                {!confirmarEliminar ? (
                  <Pressable
                    style={e.botonEliminar}
                    onPress={() => setConfirmarEliminar(true)}
                  >
                    <Text style={e.textoEliminar}>
                      Eliminar producto
                    </Text>
                  </Pressable>
                ) : (
                  <View style={e.confirmacion}>
                    <Text style={e.subtitulo}>
                      ¿Eliminar este producto?
                    </Text>

                    <Text style={e.textoSecundario}>
                      Esta acción no se puede deshacer.
                    </Text>

                    <Pressable
                      style={e.botonEliminar}
                      disabled={ocupado}
                      onPress={confirmarEliminacion}
                    >
                      <Text style={e.textoEliminar}>
                        {ocupado
                          ? 'Eliminando...'
                          : 'Confirmar eliminación'}
                      </Text>
                    </Pressable>

                    <Boton
                      texto="Cancelar"
                      secundario
                      deshabilitado={ocupado}
                      onPress={() => setConfirmarEliminar(false)}
                    />
                  </View>
                )}
              </>
            )}

            {propio && modo === 'cliente' && (
              <Text style={e.advertencia}>
                No puedes comprar tus propios productos.
              </Text>
            )}

            {usuario && !esCliente && !esDueno && !propio && (
              <Text style={e.textoSecundario}>
                Estás consultando este producto en modo lectura.
              </Text>
            )}

            {!!aviso && (
              <View style={e.aviso}>
                <Text style={e.textoAviso}>
                  {aviso}
                </Text>

                <Pressable onPress={() => setAviso('')}>
                  <Ionicons
                    name="close"
                    size={21}
                    color="#1565C0"
                  />
                </Pressable>
              </View>
            )}
          </Tarjeta>

          {/* PESTAÑAS DE INFORMACIÓN */}

          <Tarjeta>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {PESTANAS.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setPestana(p)}
                  style={[
                    e.pestana,
                    pestana === p && e.pestanaActiva,
                  ]}
                >
                  <Text
                    style={[
                      e.textoPestana,
                      pestana === p &&
                        e.textoPestanaActiva,
                    ]}
                  >
                    {p}
                    {p === 'Preguntas'
                      ? ` (${preguntas.length})`
                      : p === 'Reseñas'
                        ? ` (${totalResenas})`
                        : ''}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* ESPECIFICACIONES */}

            {pestana === 'Especificaciones' && (
              <View style={e.seccion}>
                {Object.entries(producto.caracteristicas)
                  .filter(([, valor]) => Boolean(valor))
                  .map(([clave, valor]) => (
                    <View key={clave} style={e.especificacion}>
                      <Text style={e.clave}>
                        {clave}
                      </Text>

                      <Text style={e.valor}>
                        {String(valor)}
                      </Text>
                    </View>
                  ))}

                {!Object.values(producto.caracteristicas)
                  .some(Boolean) && (
                    <Text style={e.textoSecundario}>
                      Este producto no tiene especificaciones.
                    </Text>
                  )}
              </View>
            )}

            {/* DESCRIPCIÓN */}

            {pestana === 'Descripción' && (
              <Text style={e.texto}>
                {producto.descripcion ||
                  'Este producto no tiene descripción.'}
              </Text>
            )}

            {/* PREGUNTAS */}

            {pestana === 'Preguntas' && (
              <View style={e.seccion}>
                <Text style={e.subtitulo}>
                  Preguntas sobre el producto
                </Text>

                {!!errorPreguntas && (
                  <>
                    <Text style={e.textoSecundario}>{errorPreguntas}</Text>
                    <Boton texto="Reintentar carga" secundario onPress={() => setRecarga((n) => n + 1)} />
                  </>
                )}

                {esCliente && (
                  <>
                    <TextInput
                      value={textoPregunta}
                      onChangeText={setTextoPregunta}
                      placeholder="Escribe tu pregunta..."
                      placeholderTextColor="#999999"
                      multiline
                      maxLength={MAXIMO_PREGUNTA}
                      style={e.campoPregunta}
                    />

                    <Text style={e.contador}>
                      {textoPregunta.length}/{MAXIMO_PREGUNTA}
                    </Text>

                    <Boton
                      texto={ocupado ? "Enviando..." : "Enviar pregunta"}
                      onPress={enviarPregunta}
                      deshabilitado={
                        !textoPregunta.trim() || ocupado
                      }
                    />
                  </>
                )}

                {visitante && (
                  <Boton
                    texto="Iniciar sesión para preguntar"
                    secundario
                    onPress={() => router.push('/login')}
                  />
                )}

                {!!mensajePregunta && (
                  <Text style={e.textoAviso}>{mensajePregunta}</Text>
                )}

                {!errorPreguntas && preguntas.length === 0 && (
                  <Text style={e.textoSecundario}>
                    Todavía no hay preguntas.
                  </Text>
                )}

                {preguntas.map((p) => (
                  <View key={p.id} style={e.comentario}>
                    <Text style={e.subtitulo}>
                      {p.autor}
                    </Text>

                    <Text style={e.texto}>
                      {p.texto}
                    </Text>

                    <View style={e.respuesta}>
                      <Text style={e.textoSecundario}>
                        {p.respuesta
                          ? `Respuesta: ${p.respuesta}`
                          : 'Esperando respuesta del vendedor.'}
                      </Text>
                    </View>

                    <Text style={e.fecha}>
                      {p.fecha}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* RESEÑAS */}

            {pestana === 'Reseñas' && (
              <View style={e.seccion}>
                <Text style={e.subtitulo}>
                  Opiniones de compradores
                </Text>

                {cargandoResenas ? (
                  <ActivityIndicator color={colores.primario} />
                ) : errorResenas ? (
                  <>
                    <Text style={e.textoSecundario}>{errorResenas}</Text>
                    <Boton texto="Reintentar carga" secundario onPress={() => setIntentoResenas(n => n + 1)} />
                  </>
                ) : totalResenas === 0 || promedio === null ? (
                  <Text style={e.textoSecundario}>
                    Este producto todavía no tiene reseñas.
                  </Text>
                ) : (
                  <View style={e.fila}>
                    <Ionicons
                      name="star"
                      size={27}
                      color="#F5B301"
                    />

                    <Text style={e.promedio}>
                      {promedio.toFixed(1).replace('.', ',')} / 5
                    </Text>
                  </View>
                )}

                {!cargandoResenas && !errorResenas && resenas.map((r) => (
                  <View key={r.id} style={e.comentario}>
                    <Text style={e.subtitulo}>
                      {r.autor}
                    </Text>

                    <View style={e.fila}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Ionicons
                          key={n}
                          name={
                            n <= r.estrellas
                              ? 'star'
                              : 'star-outline'
                          }
                          size={18}
                          color="#F5B301"
                        />
                      ))}
                    </View>

                    <Text style={e.texto}>
                      {r.comentario}
                    </Text>

                    <Text style={e.fecha}>
                      {r.fecha}
                    </Text>
                  </View>
                ))}
                {!cargandoResenas && !errorResenas && totalPaginasResenas > 1 && (
                  <View style={e.seccion}>
                    <Text style={e.textoSecundario}>Página {paginaResenas} de {totalPaginasResenas}</Text>
                    <Boton texto="Anterior" secundario deshabilitado={paginaResenas <= 1} onPress={() => setPaginaResenas(n => n - 1)} />
                    <Boton texto="Siguiente" secundario deshabilitado={paginaResenas >= totalPaginasResenas} onPress={() => setPaginaResenas(n => n + 1)} />
                  </View>
                )}
              </View>
            )}
          </Tarjeta>

          {/* PRODUCTOS RELACIONADOS */}

          <Tarjeta>
            <Text style={e.tituloSeccion}>
              Productos relacionados
            </Text>

            {errorRelacionados ? (
  <Text style={e.textoSecundario}>
    {errorRelacionados}
  </Text>
) : relacionados.length === 0 ? (
              <Text style={e.textoSecundario}>
                No hay productos relacionados por ahora.
              </Text>
            ) : (
              <View style={e.seccion}>
                {relacionados.map((p) => (
                  <Pressable
                    key={p.id}
                    style={e.productoRelacionado}
                    onPress={() =>
                      router.push({
                        pathname: '/producto/[id]',
                        params: { id: p.id },
                      })
                    }
                  >
                    <View style={e.imagenRelacionada}>
                      {p.fotos.length > 0 ? (
                        <Image
                          source={{ uri: p.fotos[0] }}
                          style={e.imagen}
                          resizeMode="contain"
                        />
                      ) : (
                        <Ionicons
                          name="image-outline"
                          size={32}
                          color="#B5B5B5"
                        />
                      )}
                    </View>

                    <View style={e.infoRelacionado}>
                      <Text style={e.subtitulo}>
                        {p.nombre}
                      </Text>

                      <Text style={e.precioRelacionado}>
                        {formatoPrecio(precioVigente(p).precio)}
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={colores.textoSecundario}
                    />
                  </Pressable>
                ))}
              </View>
            )}
          </Tarjeta>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// =====================================
// ESTILOS
// =====================================

const e = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: colores.fondo,
  },

  encabezado: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 4,
  },

  iconoEncabezado: {
    width: 36,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tituloEncabezado: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },

  contenido: {
    padding: 14,
    paddingBottom: 30,
    gap: 16,
  },

  centrado: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 15,
  },

  textoBlanco: {
    color: '#FFFFFF',
    fontSize: 15,
  },

  galeria: {
    height: 235,
    borderRadius: 12,
    backgroundColor: '#F3F3F3',
    overflow: 'hidden',
  },

  imagen: {
    width: '100%',
    height: '100%',
  },

  sinImagen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  indicadores: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },

  punto: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#D5D5D5',
  },

  puntoActivo: {
    backgroundColor: colores.primario,
  },

  categoria: {
    fontSize: 12,
    fontWeight: '700',
    color: colores.primario,
  },

  titulo: {
    fontSize: 24,
    fontWeight: '700',
    color: colores.texto,
  },

  tituloSeccion: {
    fontSize: 19,
    fontWeight: '700',
    color: colores.texto,
  },

  subtitulo: {
    fontSize: 15,
    fontWeight: '600',
    color: colores.texto,
  },

  texto: {
    fontSize: 14,
    color: colores.texto,
    lineHeight: 21,
  },

  textoSecundario: {
    fontSize: 13,
    color: colores.textoSecundario,
    lineHeight: 19,
  },

  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },

  precio: {
    fontSize: 30,
    fontWeight: '800',
    color: colores.primario,
  },

  precioAnterior: {
    fontSize: 15,
    color: colores.textoSecundario,
    textDecorationLine: 'line-through',
  },

  descuento: {
    color: '#2E7D32',
    fontSize: 14,
    fontWeight: '700',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
  },

  variantes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  variante: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  varianteActiva: {
    backgroundColor: colores.primario,
    borderColor: colores.primario,
  },

  varianteAgotada: {
    opacity: 0.45,
    backgroundColor: '#EEEEEE',
  },

  textoVariante: {
    fontSize: 12,
    fontWeight: '600',
    color: colores.texto,
  },

  textoVarianteActivo: {
    color: '#FFFFFF',
  },

  agotado: {
    fontSize: 10,
    color: '#D32F2F',
  },

  puntoStock: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },

  filaCantidad: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  selectorCantidad: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
  },

  botonCantidad: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  numeroCantidad: {
    minWidth: 30,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: colores.texto,
  },

  entrega: {
    backgroundColor: '#F5F6F8',
    padding: 12,
    borderRadius: 10,
    gap: 7,
  },

  botonDeseos: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.primario,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  textoBotonDeseos: {
    color: colores.primario,
    fontSize: 15,
    fontWeight: '700',
  },

  botonEliminar: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D32F2F',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  textoEliminar: {
    color: '#D32F2F',
    fontWeight: '700',
    fontSize: 15,
  },

  confirmacion: {
    gap: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#FFF1F1',
  },

  advertencia: {
    color: '#946200',
    backgroundColor: '#FFF3CD',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
  },

  aviso: {
    backgroundColor: '#E3F2FD',
    padding: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  textoAviso: {
    flex: 1,
    fontSize: 13,
    color: '#1565C0',
  },

  pestana: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#E5E5E5',
  },

  pestanaActiva: {
    borderBottomColor: colores.primario,
  },

  textoPestana: {
    fontSize: 13,
    color: colores.textoSecundario,
    fontWeight: '500',
  },

  textoPestanaActiva: {
    color: colores.primario,
    fontWeight: '700',
  },

  seccion: {
    gap: 12,
  },

  especificacion: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    gap: 4,
  },

  clave: {
    fontSize: 13,
    fontWeight: '600',
    color: colores.textoSecundario,
  },

  valor: {
    fontSize: 14,
    color: colores.texto,
  },

  campoPregunta: {
    minHeight: 85,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: colores.texto,
    textAlignVertical: 'top',
  },

  contador: {
    fontSize: 11,
    color: colores.textoSecundario,
    textAlign: 'right',
  },

  comentario: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    paddingVertical: 12,
    gap: 8,
  },

  respuesta: {
    backgroundColor: '#F4F5F7',
    padding: 10,
    borderRadius: 8,
  },

  fecha: {
    fontSize: 11,
    color: colores.textoSecundario,
  },

  promedio: {
    fontSize: 24,
    fontWeight: '700',
    color: colores.texto,
  },

  productoRelacionado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 10,
  },

  imagenRelacionada: {
    width: 70,
    height: 70,
    borderRadius: 8,
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  infoRelacionado: {
    flex: 1,
    gap: 5,
  },

  precioRelacionado: {
    fontSize: 17,
    fontWeight: '700',
    color: colores.primario,
  },
});
