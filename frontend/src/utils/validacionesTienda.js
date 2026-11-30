
import { validarRun } from './validarRun';

export const MAX_RAZON_SOCIAL = 50;
export const MAX_GIRO = 50;
export const MAX_PAGINA_WEB = 100;
export const MAX_DIRECCION_LOCAL = 500;

const FORMATO_WEB =
  /^(https?:\/\/)?([\p{L}\d-]+\.)+[\p{L}]{2,}(\/\S*)?$/u;

const largo = (valor) => (valor ?? '').trim().length;

// Formatear RUT automáticamente
export function formatearRut(valor) {
  const limpio = valor
    .toUpperCase()
    .replace(/[^0-9K]/g, '');

  if (limpio.length <= 1) return limpio;

  const cuerpo = limpio
    .slice(0, -1)
    .replace(/K/g, '')
    .slice(0, 8);

  const dv = limpio.slice(-1);

  return `${cuerpo}-${dv}`;
}

// Validar RUT
export function validarRut(valor) {
  if (!largo(valor)) {
    return 'El RUT de la empresa es obligatorio.';
  }

  const rut = valor.replace(/\./g, '').trim().toUpperCase();

  if (!/^\d{8}-[0-9K]$/.test(rut)) {
    return 'Ingresa un RUT con formato válido.';
  }

  const cuerpo = Number(rut.split('-')[0]);

  if (cuerpo < 50000000) {
    return 'El RUT de la empresa debe ser igual o superior a 50 millones.';
  }

  if (!validarRun(rut)) {
    return 'El RUT ingresado no es válido.';
  }

  return '';
}

// Validar razón social
export function validarRazonSocial(valor) {
  if (!largo(valor)) {
    return 'La razón social es obligatoria.';
  }

  if (/^\s/.test(valor)) {
    return 'La razón social no puede comenzar con espacios.';
  }

  if (valor.length > MAX_RAZON_SOCIAL) {
    return 'La razón social no puede superar los 50 caracteres.';
  }

  if (!/\p{L}/u.test(valor)) {
    return 'La razón social debe contener letras.';
  }

  return '';
}

// Validar giro comercial
export function validarGiro(valor) {
  if (!largo(valor)) {
    return 'El giro es obligatorio.';
  }

  if (/^\s/.test(valor)) {
    return 'El giro no puede comenzar con espacios.';
  }

  if (valor.length > MAX_GIRO) {
    return 'El giro no puede superar los 50 caracteres.';
  }

  if (!/\p{L}/u.test(valor)) {
    return 'El giro debe contener letras.';
  }

  return '';
}

// Validar página web
export function validarPaginaWeb(valor) {
  const texto = (valor ?? '').trim();

  if (!texto) return '';

  if (texto.length > MAX_PAGINA_WEB) {
    return `La página web no puede superar los ${MAX_PAGINA_WEB} caracteres.`;
  }

  if (!FORMATO_WEB.test(texto)) {
    return 'Ingresa una página web válida (ej: mitienda.cl).';
  }

  return '';
}

// Validar dirección
export function validarDireccionLocal(valor) {
  if (largo(valor) > MAX_DIRECCION_LOCAL) {
    return `La dirección no puede superar los ${MAX_DIRECCION_LOCAL} caracteres.`;
  }

  return '';
}