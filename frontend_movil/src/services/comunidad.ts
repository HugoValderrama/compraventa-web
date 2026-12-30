import { api, USAR_API } from './api';

export type EstadoPregunta =
  | 'todas'
  | 'pendientes'
  | 'respondidas';

export type RespuestaPregunta = {
  texto: string;
  fecha: string;
};

export type PreguntaComunidad = {
  id: number | string;
  tipo: 'producto' | 'servicio';
  publicacionId: number | string;
  publicacionNombre: string;
  texto: string;
  autor: string;
  fecha: string;
  respuesta: RespuestaPregunta | null;
};

export type PaginaComunidad<T> = {
  items: T[];
  total: number;
  pagina: number;
  totalPaginas: number;
};

// Datos para el modo demostración

const preguntasDemo: PreguntaComunidad[] = [
  {
    id: 1,
    tipo: 'producto',
    publicacionId: 1,
    publicacionNombre: 'Florero Gres Silvestre',
    texto: '¿Qué tamaños tienes disponibles?',
    autor: 'Usuario Demo',
    fecha: '2026-12-24T10:00:00',
    respuesta: {
      texto: 'Tenemos disponibles los tamaños S y M.',
      fecha: '2026-12-24T12:00:00',
    },
  },
  {
    id: 2,
    tipo: 'producto',
    publicacionId: 2,
    publicacionNombre: 'Miel de ulmo 500 g',
    texto: '¿Realizan envíos a Valdivia?',
    autor: 'Usuario Demo',
    fecha: '2026-12-24T15:00:00',
    respuesta: null,
  },
];

// Validar respuesta del backend

export function validarPaginaComunidad<T>(
  datos: PaginaComunidad<T>
): PaginaComunidad<T> {
  if (
    !datos ||
    !Array.isArray(datos.items) ||
    !Number.isSafeInteger(datos.total) ||
    datos.total < 0 ||
    !Number.isInteger(datos.pagina) ||
    datos.pagina < 1 ||
    !Number.isInteger(datos.totalPaginas) ||
    datos.totalPaginas < 0
  ) {
    throw new Error(
      'La respuesta de la API no tiene el formato esperado.'
    );
  }

  return datos;
}

// Obtener preguntas realizadas por el cliente

export async function obtenerMisPreguntas(
  estado: EstadoPregunta = 'todas',
  pagina: number = 1
): Promise<PaginaComunidad<PreguntaComunidad>> {
  if (USAR_API) {
    const datos = await api<
      PaginaComunidad<PreguntaComunidad>
    >(
      `/api/preguntas?ambito=mias&estado=${estado}&pagina=${pagina}`
    );

    return validarPaginaComunidad(datos);
  }

  let preguntas = [...preguntasDemo];

  if (estado === 'pendientes') {
    preguntas = preguntas.filter(p => !p.respuesta);
  }

  if (estado === 'respondidas') {
    preguntas = preguntas.filter(p => p.respuesta !== null);
  }

  const porPagina = 10;
  const inicio = (pagina - 1) * porPagina;

  return {
    items: preguntas.slice(inicio, inicio + porPagina),
    total: preguntas.length,
    pagina,
    totalPaginas: Math.ceil(preguntas.length / porPagina),
  };
}

// Formatear fechas

export function formatoFechaComunidad(valor: string): string {
  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return '';
  }

  return fecha.toLocaleDateString('es-CL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// ==========================================
// MIS RESEÑAS
// ==========================================

export const MAXIMO_COMENTARIO = 300;

export const ETIQUETAS_ESTRELLAS = [
  'Muy Malo',
  'Malo',
  'Regular',
  'Bueno',
  'Muy Bueno',
];

export type ResenaCliente = {
  id: string;
  titulo: string;
  calificacion: number;
  comentario: string;
  fecha: string;
};

export type PendienteCalificar = {
  id: string;
  nombre: string;
  tipo?: 'producto' | 'servicio';
  publicacionId?: number;
  ventaId?: number;
  fecha?: string;
};

export type DatosResenas = {
  resenas: ResenaCliente[];
  pendientes: PendienteCalificar[];
};

// Datos de demostración

let resenasDemo: ResenaCliente[] = [
  {
    id: 'RES-0002',
    titulo: 'Kit de herramientas Pro (Premium)',
    calificacion: 4,
    comentario:
      'Excelente calidad, llegó antes de lo esperado. Muy recomendado.',
    fecha: '2026-09-15',
  },
  {
    id: 'RES-0001',
    titulo: 'Servicio de consultoría en TI',
    calificacion: 5,
    comentario:
      'Servicio profesional y muy puntual. Superó mis expectativas.',
    fecha: '2024-09-20',
  },
];

let pendientesDemo: PendienteCalificar[] = [
  {
    id: 'PEN-0001',
    nombre: 'Mouse ergonómico Logitech',
  },
  {
    id: 'PEN-0002',
    nombre: 'Teclado mecánico Keychron K2',
  },
];

// Formatear fecha

export function formatearFechaResena(
  iso: string
): string {
  const meses = [
    'Ene', 'Feb', 'Mar', 'Abr',
    'May', 'Jun', 'Jul', 'Ago',
    'Sep', 'Oct', 'Nov', 'Dic',
  ];

  const [anio, mes, dia] = iso
    .slice(0, 10)
    .split('-');

  if (!anio || !mes || !dia || !meses[Number(mes) - 1]) {
    return '';
  }

  return `${dia} ${meses[Number(mes) - 1]} ${anio}`;
}

// Validar calificación y comentario

export function validarResena(datos: {
  calificacion: number;
  comentario: string;
}) {
  const { calificacion } = datos;
  const comentario = datos.comentario.trim();

  if (
    !Number.isInteger(calificacion) ||
    calificacion < 1 ||
    calificacion > 5
  ) {
    throw new Error(
      'Selecciona una calificación de 1 a 5 estrellas.'
    );
  }

  if (comentario.length > MAXIMO_COMENTARIO) {
    throw new Error(
      `El comentario puede tener hasta ${MAXIMO_COMENTARIO} caracteres.`
    );
  }

  return {
    calificacion,
    comentario,
  };
}

// Obtener reseñas y compras pendientes

export async function cargarResenas(): Promise<DatosResenas> {
  if (USAR_API) {
    const datos = await api<{
      resenas: (Omit<ResenaCliente, 'id' | 'comentario'> & {
        id: number; comentario: string | null;
      })[];
      pendientes: PendienteCalificar[];
    }>('/api/resenas/mias');
    if (!datos || !Array.isArray(datos.resenas) ||
        !Array.isArray(datos.pendientes)) {
      throw new Error('La respuesta de reseñas no tiene el formato esperado.');
    }
    return {
      resenas: datos.resenas.map(r => ({
        ...r, id: String(r.id), comentario: r.comentario ?? '',
      })),
      pendientes: datos.pendientes,
    };
  }

  return {
    resenas: resenasDemo.map(r => ({ ...r })),
    pendientes: pendientesDemo.map(p => ({ ...p })),
  };
}

// Publicar una reseña

export async function enviarResena(
  pendienteSeleccionado: PendienteCalificar,
  datos: {
    calificacion: number;
    comentario: string;
  }
): Promise<ResenaCliente> {
  const limpio = validarResena(datos);
  const pendienteId = pendienteSeleccionado.id;

  if (USAR_API) {
    const { tipo, publicacionId, ventaId, nombre } = pendienteSeleccionado;
    if ((tipo !== 'producto' && tipo !== 'servicio') ||
        typeof publicacionId !== 'number' || !Number.isInteger(publicacionId) || publicacionId <= 0 ||
        typeof ventaId !== 'number' || !Number.isInteger(ventaId) || ventaId <= 0) {
      throw new Error('La compra seleccionada no tiene identificadores válidos.');
    }
    const nueva = await api<{
      id: number; puntuacion: number; comentario: string | null; fecha: string;
    }>('/api/resenas', {
      metodo: 'POST',
      cuerpo: { tipo, publicacionId, ventaId,
        puntuacion: limpio.calificacion, comentario: limpio.comentario },
    });
    return {
      id: String(nueva.id), titulo: nombre,
      calificacion: nueva.puntuacion,
      comentario: nueva.comentario ?? '', fecha: nueva.fecha,
    };
  }

  const pendiente = pendientesDemo.find(
    p => p.id === pendienteId
  );

  if (!pendiente) {
    throw new Error(
      'Ese producto ya no está pendiente por calificar.'
    );
  }

  const siguiente = resenasDemo.reduce(
    (max, r) =>
      Math.max(
        max,
        Number(r.id.replace('RES-', ''))
      ),
    0
  ) + 1;

  const hoy = new Date();

  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');

  const nueva: ResenaCliente = {
    id: `RES-${String(siguiente).padStart(4, '0')}`,
    titulo: pendiente.nombre,
    calificacion: limpio.calificacion,
    comentario: limpio.comentario,
    fecha: `${anio}-${mes}-${dia}`,
  };

  resenasDemo = [nueva, ...resenasDemo];

  pendientesDemo = pendientesDemo.filter(
    p => p.id !== pendienteId
  );

  return { ...nueva };
}

// ==========================================
// PREGUNTAS RECIBIDAS - EMPRENDEDOR
// ==========================================

export const MAXIMO_RESPUESTA = 300;

let preguntasRecibidasDemo: PreguntaComunidad[] = [
  {
    id: 101,
    tipo: 'producto',
    publicacionId: 1,
    publicacionNombre: 'Florero Gres Silvestre',
    texto: '¿Realizan envíos a Valdivia?',
    autor: 'Sofía Torres',
    fecha: '2026-12-25T13:40:00',
    respuesta: null,
  },
  {
    id: 102,
    tipo: 'servicio',
    publicacionId: 2,
    publicacionNombre: 'Taller de cerámica inicial',
    texto: '¿Necesito experiencia previa?',
    autor: 'Pablo Fuentes',
    fecha: '2026-12-25T11:10:00',
    respuesta: null,
  },
  {
    id: 103,
    tipo: 'producto',
    publicacionId: 1,
    publicacionNombre: 'Florero Gres Silvestre',
    texto: '¿Se puede usar con agua?',
    autor: 'María López',
    fecha: '2026-12-24T18:20:00',
    respuesta: null,
  },
];

// Obtener preguntas recibidas

export async function obtenerPreguntasRecibidas(
  estado: EstadoPregunta = 'pendientes',
  pagina: number = 1
): Promise<PaginaComunidad<PreguntaComunidad>> {

  if (USAR_API) {
    const datos = await api<
      PaginaComunidad<PreguntaComunidad>
    >(
      `/api/emprendedor/preguntas?estado=${estado}&pagina=${pagina}`
    );

    return validarPaginaComunidad(datos);
  }

  let preguntas = [...preguntasRecibidasDemo];

  if (estado === 'pendientes') {
    preguntas = preguntas.filter(
      p => p.respuesta === null
    );
  }

  if (estado === 'respondidas') {
    preguntas = preguntas.filter(
      p => p.respuesta !== null
    );
  }

  const porPagina = 10;
  const inicio = (pagina - 1) * porPagina;

  return {
    items: preguntas.slice(inicio, inicio + porPagina),
    total: preguntas.length,
    pagina,
    totalPaginas: Math.ceil(
      preguntas.length / porPagina
    ),
  };
}

// Validar respuesta

export function validarRespuestaPregunta(
  texto: string
): string {

  const respuesta = texto.trim();

  if (!respuesta) {
    throw new Error(
      'Debes escribir una respuesta.'
    );
  }

  if (respuesta.length > MAXIMO_RESPUESTA) {
    throw new Error(
      `La respuesta puede tener hasta ${MAXIMO_RESPUESTA} caracteres.`
    );
  }

  return respuesta;
}

// Enviar respuesta

export async function responderPregunta(
  preguntaId: number | string,
  texto: string
): Promise<void> {

  const respuesta = validarRespuestaPregunta(texto);

  if (USAR_API) {
    await api(
      `/api/preguntas/${encodeURIComponent(String(preguntaId))}/respuesta`,
      {
        metodo: 'POST',
        cuerpo: {
          texto: respuesta,
        },
      }
    );

    return;
  }

  const pregunta = preguntasRecibidasDemo.find(
    p => p.id === preguntaId
  );

  if (!pregunta) {
    throw new Error(
      'No se encontró la pregunta.'
    );
  }

  if (pregunta.respuesta !== null) {
    throw new Error(
      'Esta pregunta ya fue respondida.'
    );
  }

  preguntasRecibidasDemo = preguntasRecibidasDemo.map(
    p =>
      p.id === preguntaId
        ? {
            ...p,
            respuesta: {
              texto: respuesta,
              fecha: new Date().toISOString(),
            },
          }
        : p
  );
}

// Formato de fecha y hora

export function formatoFechaPregunta(
  valor: string
): string {

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return '';
  }

  const hoy = new Date();

  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);

  const hora = fecha.toLocaleTimeString(
    'es-CL',
    {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }
  );

  if (
    fecha.toDateString() === hoy.toDateString()
  ) {
    return `Hoy, ${hora}`;
  }

  if (
    fecha.toDateString() === ayer.toDateString()
  ) {
    return `Ayer, ${hora}`;
  }

  return `${formatoFechaComunidad(valor)}, ${hora}`;
}