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