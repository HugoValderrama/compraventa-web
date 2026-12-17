import type { Direccion } from '@/types';
// TODO: conectar API
export const getAddresses = async (): Promise<Direccion[]> => [
  { id: 1, nombre: 'Casa', calle: 'Calle Ejemplo 123, Osorno' },
  { id: 2, nombre: 'Trabajo', calle: 'Avenida Ejemplo 456, Puerto Varas' },
];
