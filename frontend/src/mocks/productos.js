import { apiFetch } from '../services/api'; // ajusta la ruta si tu api.js está en otra carpeta
import { normalizarProducto } from '../utils/productos';
import { hoyISO } from '../utils/formatos';


const RETARDO_MS = 500;
const esperar = (ms = RETARDO_MS) => new Promise((resolve) => setTimeout(resolve, ms));

const CATEGORIAS = [
  { id: 'c1', nombre: 'Cerámicas artesanales' },
  { id: 'c2', nombre: 'Textiles' },
  { id: 'c3', nombre: 'Joyería artesanal' },
  { id: 'c4', nombre: 'Madera y muebles' },
  { id: 'c5', nombre: 'Cuero y marroquinería' },
  { id: 'c6', nombre: 'Alimentos y conservas' },
  { id: 'c7', nombre: 'Decoración del hogar' },
];

// En el backend, GET /api/products/:id debe incluir la tienda del emprendedor.
const TIENDAS = {
  1: { id: 1, nombre: 'Pérez y Soto Artesanías SpA' },
  2: { id: 2, nombre: 'Taller Newen' },
};

// Fotos de prueba (SVG en línea) para ver la galería sin archivos reales.
const foto = (color, texto) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${color}"/><text x="300" y="320" font-size="40" text-anchor="middle" fill="#fff" font-family="sans-serif">${texto}</text></svg>`
  )}`;

// En memoria: se reinicia al recargar.
//  1: variantes con stock normal, bajo y agotado + 3 fotos (dueño: emprendedor 1)
//  2: de otro emprendedor, sin productos relacionados
//  3: con oferta vigente
//  4: variante única sin nombre
//  5: INACTIVO (solo lo ve su dueño)
//  6: restricción de edad (+18)
let productosMock = [
  {
    id: '1',
    emprendedorId: 1,
    nombre: 'Florero Gres Silvestre',
    descripcion: 'Florero de gres con acabado rústico, hecho a mano.',
    categoria: 'Cerámicas artesanales',
    precio: 19990,
    tipoVariante: 'Tamaño',
    variantes: [
      { id: 'v1', etiqueta: 'S (Pequeño)', sku: 'FLO-S', stock: 25 },
      { id: 'v2', etiqueta: 'M (Mediano)', sku: 'FLO-M', stock: 6 },
      { id: 'v3', etiqueta: 'L (Grande)', sku: 'FLO-L', stock: 0 },
    ],
    fotos: [foto('#7a5c3e', 'Florero 1'), foto('#9c7a55', 'Florero 2'), foto('#5c452d', 'Florero 3')],
    caracteristicas: {
      Material: 'Cerámica de alta temperatura (Gres)',
      Dimensiones: '15 cm de alto × 10 cm de diámetro',
      Peso: '450 gramos',
      Origen: 'Elaborado artesanalmente, Valparaíso',
    },
    envio: { retiroEnTaller: true, despacho: true, costoEnvio: 3500, diasPreparacion: 3 },
    restriccionEdad: false,
    activo: true,
    oferta: null,
  },
  {
    id: '2',
    emprendedorId: 2,
    nombre: 'Telar Mapuche Mediano',
    descripcion: 'Telar tradicional tejido a mano en lana de oveja.',
    categoria: 'Textiles',
    precio: 45000,
    tipoVariante: 'Color',
    variantes: [{ id: 'v1', etiqueta: 'Natural', sku: 'TEL-N', stock: 3 }],
    fotos: [],
    caracteristicas: { Material: 'Lana de oveja', Dimensiones: '', Peso: '', Origen: 'Araucanía' },
    envio: { retiroEnTaller: false, despacho: true, costoEnvio: 5000, diasPreparacion: 7 },
    restriccionEdad: false,
    activo: true,
    oferta: null,
  },
  {
    id: '3',
    emprendedorId: 2,
    nombre: 'Taza de Greda Esmaltada',
    descripcion: 'Taza de greda esmaltada, apta para lavavajillas.',
    categoria: 'Cerámicas artesanales',
    precio: 8990,
    tipoVariante: 'Color',
    variantes: [
      { id: 'v1', etiqueta: 'Azul', sku: 'TAZ-A', stock: 12 },
      { id: 'v2', etiqueta: 'Verde', sku: 'TAZ-V', stock: 3 },
    ],
    fotos: [foto('#3b6ea5', 'Taza')],
    caracteristicas: { Material: 'Greda esmaltada', Dimensiones: '9 cm de alto', Peso: '320 gramos', Origen: 'Pomaire' },
    envio: { retiroEnTaller: false, despacho: true, costoEnvio: 0, diasPreparacion: 2 },
    restriccionEdad: false,
    activo: true,
    oferta: { fechaInicio: '2026-10-01', fechaFin: '2027-12-31', precioOferta: 6990 },
  },
  {
    id: '4',
    emprendedorId: 1,
    nombre: 'Plato Hondo de Gres',
    descripcion: 'Plato hondo de gres con esmalte natural, ideal para sopas.',
    categoria: 'Cerámicas artesanales',
    precio: 12990,
    tipoVariante: 'Tamaño',
    variantes: [{ id: 'v1', etiqueta: '', sku: 'PLA-1', stock: 9 }],
    fotos: [],
    caracteristicas: { Material: 'Gres', Dimensiones: '', Peso: '', Origen: '' },
    envio: { retiroEnTaller: true, despacho: false, costoEnvio: 0, diasPreparacion: 1 },
    restriccionEdad: false,
    activo: true,
    oferta: null,
  },
  {
    id: '5',
    emprendedorId: 1,
    nombre: 'Mate de Greda',
    descripcion: 'Mate de greda con virola de alpaca. Temporalmente sin publicar.',
    categoria: 'Cerámicas artesanales',
    precio: 15000,
    tipoVariante: 'Tamaño',
    variantes: [{ id: 'v1', etiqueta: '', sku: '', stock: 5 }],
    fotos: [],
    caracteristicas: { Material: '', Dimensiones: '', Peso: '', Origen: '' },
    envio: { retiroEnTaller: true, despacho: true, costoEnvio: 2500, diasPreparacion: 2 },
    restriccionEdad: false,
    activo: false,
    oferta: null,
  },
  {
    id: '6',
    emprendedorId: 2,
    nombre: 'Licor de Murta Artesanal',
    descripcion: 'Licor de murta elaborado de forma artesanal, botella de 500 ml.',
    categoria: 'Alimentos y conservas',
    precio: 12000,
    tipoVariante: 'Sabor',
    variantes: [{ id: 'v1', etiqueta: 'Murta', sku: 'LIC-M', stock: 4 }],
    fotos: [],
    caracteristicas: { Material: 'Murta y alcohol de caña', Dimensiones: '500 ml', Peso: '', Origen: 'Chiloé' },
    envio: { retiroEnTaller: true, despacho: true, costoEnvio: 4000, diasPreparacion: 4 },
    restriccionEdad: true,
    activo: true,
    oferta: null,
  },
];

const PREGUNTAS = {
  1: [
    { id: 'q1', autor: 'Camila R.', texto: '¿El florero es apto para agua?', respuesta: 'Sí, está esmaltado por dentro y es impermeable.', fecha: '2026-10-02' },
    { id: 'q2', autor: 'Diego M.', texto: '¿Hacen envíos a Punta Arenas?', respuesta: null, fecha: '2026-10-15' },
  ],
};

const RESENAS = {
  1: [
    { id: 'r1', autor: 'Valentina P.', estrellas: 5, comentario: 'Hermoso, llegó muy bien embalado.', fecha: '2026-09-20' },
    { id: 'r2', autor: 'Jorge T.', estrellas: 4, comentario: 'Buena calidad, el color es un poco más oscuro que en la foto.', fecha: '2026-10-01' },
  ],
  3: [{ id: 'r3', autor: 'Ana L.', estrellas: 5, comentario: 'Perfecta para el café de la mañana.', fecha: '2026-10-10' }],
};

const deseosMock = [];

const copia = (producto) => ({
  ...normalizarProducto(structuredClone(producto)),
  tienda: TIENDAS[producto.emprendedorId] ?? null,
});

// Solo para otros mocks (p. ej. el carrito): lectura síncrona, sin retardo. No es un endpoint.
export const obtenerProductoMock = (id) => {
  const p = productosMock.find((x) => x.id === id);
  return p ? normalizarProducto(structuredClone(p)) : null;
};

// Solo para otros mocks (inventario, dashboard): acceso síncrono a la MISMA fuente. No son endpoints.
export const listarProductosMock = () =>
  productosMock.map((p) => normalizarProducto(structuredClone(p)));

export function actualizarStockVarianteMock(productoId, varianteId, stock) {
  productosMock = productosMock.map((p) => {
    if (p.id !== productoId) return p;
    const base = normalizarProducto(structuredClone(p));
    return {
      ...base,
      variantes: base.variantes.map((v) => (v.id === varianteId ? { ...v, stock } : v)),
    };
  });
}

// Solo para otros mocks (preguntas, dashboard): acceso síncrono a la MISMA fuente. No es un endpoint.
export const listarPreguntasMock = () =>
  Object.entries(PREGUNTAS).flatMap(([productoId, lista]) =>
    lista.map((pregunta) => ({ ...pregunta, productoId }))
  );

// ---------------------------------------------------------------------------
// Conectado a la API
// ---------------------------------------------------------------------------

// Backend -> frontend: casi igual, solo se normaliza. La "tienda" aún no la entrega el backend.
const desdeApi = (p) => ({ ...normalizarProducto(p), tienda: null });

// Frontend -> backend.
function aCuerpo(data) {
  const cuerpo = { ...data };
  delete cuerpo.emprendedorId; // el dueño sale del token, no del cuerpo

  // La API espera el id de la variante como TEXTO (las variantes nuevas llevan un id inventado y se crean).
  cuerpo.variantes = data.variantes.map((v) => ({ ...v, id: String(v.id) }));

  // Red de seguridad: ProductoForm sube los archivos ANTES de guardar, así que aquí solo deberían
  // llegar URLs reales. Las "blob:" no sirven fuera del navegador.
  cuerpo.fotos = (data.fotos ?? []).filter((u) => u && !u.startsWith('blob:') && u.length <= 2000);

  // Sin características vacías.
  cuerpo.caracteristicas = Object.fromEntries(
    Object.entries(data.caracteristicas ?? {}).filter(([, valor]) => valor)
  );
  return cuerpo;
}

// GET /api/categorias -> { success, message, data: [ { id, nombre, categoriaPadreId, subcategorias } ] }
// El backend devuelve un árbol; los formularios necesitan una lista plana.
export const aplanarCategorias = (lista = []) =>
  lista.flatMap((c) => [
    { id: c.id, nombre: c.nombre, categoriaPadreId: c.categoriaPadreId ?? null },
    ...aplanarCategorias(c.subcategorias ?? []),
  ]);

export const getCategories = async () => {
  const respuesta = await apiFetch('/categorias');
  const lista = Array.isArray(respuesta) ? respuesta : (respuesta?.data ?? []);
  return aplanarCategorias(lista);
};

// GET /api/me/products  ("Mis productos").
// Sin emprendedorId (catálogo de clientes) sigue el mock: aún no hay endpoint público.
export async function getProducts({ emprendedorId } = {}) {
  if (emprendedorId === undefined) {
    await esperar();
    return productosMock.map(copia);
  }
  const lista = await apiFetch('/me/products');
  return lista.map(desdeApi);
}

// GET /api/products/:id
export async function getProduct(id) {
  return desdeApi(await apiFetch(`/products/${id}`));
}

// POST /api/products
export async function createProduct(data) {
  const creado = await apiFetch('/products', { method: 'POST', body: JSON.stringify(aCuerpo(data)) });
  return desdeApi(creado);
}

// PUT /api/products/:id
export async function updateProduct(id, data) {
  const editado = await apiFetch(`/products/${id}`, { method: 'PUT', body: JSON.stringify(aCuerpo(data)) });
  return desdeApi(editado);
}

// DELETE /api/products/:id   (409 si el producto tiene ventas, devoluciones o reseñas)
export async function deleteProduct(id) {
  await apiFetch(`/products/${id}`, { method: 'DELETE' });
  return { ok: true };
}

// POST /api/uploads/fotos   (multipart/form-data, campo "archivo")  ->  { url }
// Sube UNA imagen (JPG o PNG, máx. 5 MB) y devuelve la URL pública que se guarda en el producto.
export async function subirFoto(archivo) {
  const formData = new FormData();
  formData.append('archivo', archivo);
  const { url } = await apiFetch('/uploads/fotos', { method: 'POST', body: formData });
  return url;
}

// ---------------------------------------------------------------------------
// Sin endpoint todavía
// ---------------------------------------------------------------------------

// TODO: conectar API  (GET /api/products/:id/related)
export async function getRelatedProducts() {
  return [];
}

// TODO: conectar API  (GET /api/products/:id/questions)
export async function getQuestions() {
  return [];
}

// TODO: conectar API  (GET /api/products/:id/reviews)
export async function getReviews() {
  return [];
}

// TODO: conectar API
// POST /api/products/:id/questions   (el autor sale de la sesión)
export async function createQuestion(id, texto) {
  await esperar();
  const limpio = (texto ?? '').trim();
  if (!productosMock.some((p) => p.id === id)) throw new Error('El producto ya no existe.');
  if (!limpio || limpio.length > 100) throw new Error('La pregunta debe tener entre 1 y 100 caracteres.');
  const nueva = { id: crypto.randomUUID(), autor: 'Tú', texto: limpio, respuesta: null, fecha: hoyISO() };
  PREGUNTAS[id] = [nueva, ...(PREGUNTAS[id] ?? [])];
  return { ...nueva };
}

// TODO: conectar API  (POST /api/wishlist)
export async function addToWishlist(productId) {
  await esperar(300);
  if (!productosMock.some((p) => p.id === productId)) throw new Error('El producto ya no existe.');
  if (!deseosMock.includes(productId)) deseosMock.push(productId);
  return { ok: true };
}