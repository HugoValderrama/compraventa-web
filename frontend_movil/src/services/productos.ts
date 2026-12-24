import { api, USAR_API } from './api';

export type Variante = {
  id: string;
  etiqueta: string;
  sku: string;
  stock: number;
};

export type Producto = {
  id: string;
  emprendedorId: string | number | null;
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: number;
  tipoVariante: string;
  variantes: Variante[];
  fotos: string[];
  caracteristicas: Record<string, string>;
  tienda: {
    id: string | number;
    nombre: string;
  } | null;
  envio: {
    retiroEnTaller: boolean;
    despacho: boolean;
    costoEnvio: number;
    diasPreparacion: number;
  };
  restriccionEdad: boolean;
  activo: boolean;
  oferta: {
    fechaInicio: string;
    fechaFin: string;
    precioOferta: number;
  } | null;
};

export type Pregunta = {
  id: string;
  autor: string;
  texto: string;
  respuesta: string | null;
  fecha: string;
};

export type Resena = {
  id: string;
  autor: string;
  estrellas: number;
  comentario: string;
  fecha: string;
};

export const STOCK_BAJO = 10;

export function normalizarProducto(raw: any): Producto {
  const etiquetas = Array.isArray(raw.tamaños)
    ? raw.tamaños
    : String(raw.tamaños ?? '')
        .split(',')
        .map((t: string) => t.trim())
        .filter(Boolean);

  const variantes =
    Array.isArray(raw.variantes) && raw.variantes.length
      ? raw.variantes
      : etiquetas.length
        ? etiquetas.map((etiqueta: string, i: number) => ({
            id: `v${i + 1}`,
            etiqueta,
            sku: '',
            stock: i === 0 ? Number(raw.stock) || 0 : 0,
          }))
        : [
            {
              id: 'v1',
              etiqueta: '',
              sku: '',
              stock: Number(raw.stock) || 0,
            },
          ];

  return {
    id: String(raw.id),
    emprendedorId: raw.emprendedorId ?? null,
    nombre: raw.nombre ?? '',
    descripcion: raw.descripcion ?? '',
    categoria: raw.categoria ?? 'Productos',
    precio: Number(raw.precio) || 0,
    tipoVariante: raw.tipoVariante || 'Tamaño',

    variantes: variantes.map((v: any, i: number) => ({
      id: String(v.id ?? `v${i + 1}`),
      etiqueta: v.etiqueta ?? '',
      sku: v.sku ?? '',
      stock: Math.max(0, Number(v.stock) || 0),
    })),

    fotos: Array.isArray(raw.fotos) && raw.fotos.length
      ? raw.fotos
      : raw.imagen
        ? [raw.imagen]
        : [],

    caracteristicas: raw.caracteristicas ?? {
      Material: raw.material ?? '',
      Dimensiones: raw.dimensiones ?? '',
      Peso: raw.peso ?? '',
      Origen: raw.origen ?? '',
    },

    tienda: raw.tienda ?? null,

    envio: {
      retiroEnTaller: false,
      despacho: true,
      costoEnvio: 0,
      diasPreparacion: 1,
      ...(raw.envio ?? {}),
    },

    restriccionEdad: Boolean(raw.restriccionEdad),
    activo: raw.activo ?? true,
    oferta: raw.oferta ?? null,
  };
}

export function stockTotal(producto: Producto): number {
  return producto.variantes.reduce(
    (total, variante) => total + variante.stock,
    0
  );
}

export function precioVigente(
  producto: Producto,
  hoy = new Date()
) {
  const oferta = producto.oferta;

  if (oferta && producto.precio > 0) {
    const inicio = new Date(oferta.fechaInicio);
    const termino = new Date(oferta.fechaFin);

    if (/^\d{4}-\d{2}-\d{2}$/.test(oferta.fechaInicio)) {
      inicio.setTime(
        new Date(`${oferta.fechaInicio}T00:00:00`).getTime()
      );
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(oferta.fechaFin)) {
      termino.setTime(
        new Date(`${oferta.fechaFin}T23:59:59.999`).getTime()
      );
    }

    if (
      inicio <= hoy &&
      hoy <= termino &&
      oferta.precioOferta >= 0 &&
      oferta.precioOferta < producto.precio
    ) {
      return {
        precio: oferta.precioOferta,
        precioNormal: producto.precio,
        descuento: Math.round(
          (1 - oferta.precioOferta / producto.precio) * 100
        ),
      };
    }
  }

  return {
    precio: producto.precio,
    precioNormal: null,
    descuento: 0,
  };
}

export function formatoPrecio(precio: number): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(precio);
}

// ========================================
// PRODUCTOS DE DEMOSTRACIÓN
// ========================================

let productosDemo: Producto[] = [
  normalizarProducto({
    id: '1',
    emprendedorId: 2,
    nombre: 'Florero Gres Silvestre',
    descripcion:
      'Florero de gres con acabado rústico, hecho a mano.',
    categoria: 'Cerámicas artesanales',
    precio: 19990,
    tipoVariante: 'Tamaño',

    variantes: [
      {
        id: 'v1',
        etiqueta: 'S (Pequeño)',
        sku: 'FLO-S',
        stock: 3,
      },
      {
        id: 'v2',
        etiqueta: 'M (Mediano)',
        sku: 'FLO-M',
        stock: 2,
      },
      {
        id: 'v3',
        etiqueta: 'L (Grande)',
        sku: 'FLO-L',
        stock: 0,
      },
    ],

    fotos: [],

    tienda: {
      id: 2,
      nombre: 'Taller Tierra',
    },

    caracteristicas: {
      Material: 'Cerámica de alta temperatura (Gres)',
      Dimensiones: '15 cm de alto × 10 cm de diámetro',
      Peso: '450 gramos',
      Origen: 'Elaborado artesanalmente, Valparaíso',
    },

    envio: {
      retiroEnTaller: true,
      despacho: true,
      costoEnvio: 3500,
      diasPreparacion: 3,
    },

    activo: true,
    restriccionEdad: false,
    oferta: null,
  }),

  normalizarProducto({
    id: '2',
    emprendedorId: 3,
    nombre: 'Miel de ulmo 500 g',
    descripcion: 'Miel artesanal de ulmo.',
    categoria: 'Alimentos y conservas',
    precio: 6990,
    stock: 10,
    fotos: [],

    tienda: {
      id: 3,
      nombre: 'Colmenares del Lago',
    },

    caracteristicas: {
      Peso: '500 gramos',
    },

    envio: {
      retiroEnTaller: true,
      despacho: true,
      costoEnvio: 0,
      diasPreparacion: 1,
    },
  }),

  normalizarProducto({
    id: '3',
    emprendedorId: 1,
    nombre: 'Taza de Greda Esmaltada',
    descripcion: 'Taza artesanal de greda esmaltada.',
    categoria: 'Cerámicas artesanales',
    precio: 8990,
    stock: 12,
    fotos: [],

    tienda: {
      id: 1,
      nombre: 'Taller Newen',
    },

    caracteristicas: {
      Material: 'Greda esmaltada',
      Peso: '320 gramos',
      Origen: 'Pomaire',
    },

    oferta: {
      fechaInicio: '2026-10-01',
      fechaFin: '2027-12-31',
      precioOferta: 6990,
    },
  }),
];

const preguntasDemo: Record<string, Pregunta[]> = {
  '1': [
    {
      id: 'q1',
      autor: 'Camila R.',
      texto: '¿El florero es apto para agua?',
      respuesta: 'Sí, está esmaltado por dentro.',
      fecha: '2026-10-02',
    },
    {
      id: 'q2',
      autor: 'Diego M.',
      texto: '¿Hacen envíos a Punta Arenas?',
      respuesta: null,
      fecha: '2026-10-15',
    },
  ],
};

const resenasDemo: Record<string, Resena[]> = {
  '1': [
    {
      id: 'r1',
      autor: 'Valentina P.',
      estrellas: 5,
      comentario: 'Hermoso, llegó muy bien embalado.',
      fecha: '2026-09-20',
    },
    {
      id: 'r2',
      autor: 'Jorge T.',
      estrellas: 4,
      comentario: 'Buena calidad.',
      fecha: '2026-10-01',
    },
  ],
};

const deseosDemo = new Set<string>();

// ========================================
// SERVICIOS
// ========================================

export async function obtenerProducto(
  id: string
): Promise<Producto | null> {
  if (USAR_API) {
    const respuesta = await api<any>(
      `/api/products/${encodeURIComponent(id)}`,
      { auth: false }
    );

    return normalizarProducto(respuesta?.data ?? respuesta);
  }

  return productosDemo.find((p) => p.id === id) ?? null;
}

export async function obtenerRelacionados(
  id: string
): Promise<Producto[]> {
  if (USAR_API) return [];

  const producto = productosDemo.find((p) => p.id === id);

  return productosDemo.filter(
    (p) =>
      p.id !== id &&
      p.activo &&
      p.categoria === producto?.categoria
  );
}

export async function obtenerPreguntas(
  id: string
): Promise<Pregunta[]> {
  if (USAR_API) return [];

  return [...(preguntasDemo[id] ?? [])];
}

export async function obtenerResenas(
  id: string
): Promise<Resena[]> {
  if (USAR_API) return [];

  return [...(resenasDemo[id] ?? [])];
}

export async function crearPregunta(
  id: string,
  texto: string,
  autor: string
): Promise<Pregunta> {
  if (USAR_API) {
    throw new Error(
      'El servicio de preguntas aún no está conectado.'
    );
  }

  const limpio = texto.trim();

  if (!limpio || limpio.length > 100) {
    throw new Error(
      'La pregunta debe tener entre 1 y 100 caracteres.'
    );
  }

  const nueva: Pregunta = {
    id: `q-${Date.now()}`,
    autor,
    texto: limpio,
    respuesta: null,
    fecha: new Date().toISOString().slice(0, 10),
  };

  preguntasDemo[id] = [
    nueva,
    ...(preguntasDemo[id] ?? []),
  ];

  return nueva;
}

export function estaEnDeseos(id: string): boolean {
  return deseosDemo.has(id);
}

export async function cambiarDeseo(
  id: string
): Promise<boolean> {
  if (USAR_API) {
    throw new Error(
      'La lista de deseos aún no está conectada.'
    );
  }

  if (deseosDemo.has(id)) {
    deseosDemo.delete(id);
    return false;
  }

  deseosDemo.add(id);
  return true;
}

export async function eliminarProducto(
  id: string
): Promise<void> {
  if (USAR_API) {
    await api(`/api/products/${encodeURIComponent(id)}`, {
      metodo: 'DELETE',
    });

    return;
  }

  productosDemo = productosDemo.filter((p) => p.id !== id);
}