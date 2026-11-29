import { apiFetch } from '../services/api'; // ajusta la ruta si tu api.js está en otra carpeta
import { getProducts } from './productos';

const obtenerFechaLocal = () => {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
};

// Cálculo local del estado (la API también entrega "estadoOferta" ya calculado).
export const obtenerEstadoOferta = (oferta) => {
  if (!oferta) return 'Sin oferta';

  const hoy = obtenerFechaLocal();

  if (hoy < oferta.fechaInicio) return 'Programada';
  if (hoy > oferta.fechaFin) return 'Finalizada';

  return 'Activa';
};

// Misma validación que hace la API, para mostrar el mensaje antes de enviar.
const validarOferta = (precioNormal, datos) => {
  const { fechaInicio, fechaFin, precioOferta } = datos;
  const precio = Number(precioOferta);

  const formatoFecha = /^\d{4}-\d{2}-\d{2}$/;

  if (!fechaInicio || !fechaFin) {
    throw new Error('Debes ingresar ambas fechas.');
  }

  if (!formatoFecha.test(fechaInicio) || !formatoFecha.test(fechaFin)) {
    throw new Error('Las fechas deben tener un año de exactamente 4 dígitos.');
  }

  if (fechaFin < fechaInicio) {
    throw new Error('La fecha de término no puede ser anterior al inicio.');
  }

  if (!Number.isFinite(precio) || precio <= 0) {
    throw new Error('El precio de oferta debe ser mayor que cero.');
  }

  // La API recibe el precio como número entero.
  if (!Number.isInteger(precio)) {
    throw new Error('El precio de oferta debe ser un número entero.');
  }

  if (precio >= Number(precioNormal)) {
    throw new Error('El precio de oferta debe ser menor que el precio normal.');
  }

  return {
    fechaInicio,
    fechaFin,
    precioOferta: precio,
  };
};

// API -> forma que usa la pantalla: un "producto" con su oferta dentro.
// El id es el del PRODUCTO; el de la oferta va en oferta.id (la API lo pide para editar).
const aItem = (o) => ({
  id: o.bienId,
  nombre: o.bienNombre,
  precio: o.precioNormal,
  oferta: {
    id: o.id,
    fechaInicio: o.fechaInicio,
    fechaFin: o.fechaFin,
    precioOferta: o.precioOferta,
  },
  estadoOferta: o.estadoOferta,
});

// GET /api/me/products  ->  productos del emprendedor (los activos).
export const obtenerProductosParaOferta = async (emprendedorId) => {
  const productos = await getProducts({ emprendedorId });

  return productos.filter((producto) => producto.activo !== false);
};

// GET /api/me/ofertas  ->  ofertas de mis productos (activas, programadas y finalizadas).
// Las ofertas de servicios también vienen de la API, pero esta pantalla solo muestra productos.
export const obtenerOfertas = async () => {
  const lista = await apiFetch('/me/ofertas');

  return lista.filter((o) => o.tipo === 'producto').map(aItem);
};

// POST /api/ofertas
export const crearOferta = async (emprendedorId, productoId, datos) => {
  const productos = await getProducts({ emprendedorId });

  const producto = productos.find(
    (item) => String(item.id) === String(productoId)
  );

  if (!producto) {
    throw new Error('No se encontró el producto seleccionado.');
  }

  if (producto.activo === false) {
    throw new Error('No puedes crear ofertas para un producto inactivo.');
  }

  // GET /api/me/products solo trae la oferta activa o programada del producto.
  if (producto.oferta) {
    throw new Error('Este producto ya tiene una oferta registrada.');
  }

  const oferta = validarOferta(producto.precio, datos);

  const creada = await apiFetch('/ofertas', {
    method: 'POST',
    body: JSON.stringify({
      tipo: 'producto',
      bienId: Number(producto.id),
      ...oferta,
    }),
  });

  return aItem(creada);
};

// PUT /api/ofertas/:id
// Ojo: el segundo parámetro es el id de la OFERTA (oferta.id), no el del producto.
export const actualizarOferta = async (_emprendedorId, ofertaId, datos) => {
  const lista = await apiFetch('/me/ofertas');

  const actual = lista.find(
    (o) => o.tipo === 'producto' && String(o.id) === String(ofertaId)
  );

  if (!actual) {
    throw new Error('No se encontró la oferta que deseas editar.');
  }

  if (actual.estadoOferta === 'Finalizada') {
    throw new Error('Una oferta finalizada no se puede modificar.');
  }

  const oferta = validarOferta(actual.precioNormal, datos);

  const editada = await apiFetch(`/ofertas/${ofertaId}`, {
    method: 'PUT',
    body: JSON.stringify(oferta),
  });

  return aItem(editada);
};