import { useCallback, useEffect, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';

import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';

import { getEmpresa } from '../../mocks/usuario';
import { apiFetch } from '../../services/api';

import {
  obtenerOfertas,
  obtenerProductosParaOferta,
  obtenerServiciosParaOferta,
  crearOferta,
  actualizarOferta,
} from '../../mocks/ofertas';

import Pantalla from '../Servicios/Pantalla';
import EncabezadoPagina from '../../components/molecules/EncabezadoPagina';

const formatoPrecio = (precio) =>
  Number(precio).toLocaleString('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  });

const estadoColor = (estado) => {
  switch (estado) {
    case 'Activa':
      return 'success';
    case 'Programada':
      return 'info';
    case 'Finalizada':
      return 'default';
    default:
      return 'default';
  }
};

const FILTROS = [
  {
    valor: 'todas',
    etiqueta: 'Todas',
    coincide: () => true,
  },
  {
    valor: 'Activa',
    etiqueta: 'Activas',
    coincide: (oferta) => oferta.estadoOferta === 'Activa',
  },
  {
    valor: 'Programada',
    etiqueta: 'Programadas',
    coincide: (oferta) => oferta.estadoOferta === 'Programada',
  },
  {
    valor: 'Finalizada',
    etiqueta: 'Finalizadas',
    coincide: (oferta) => oferta.estadoOferta === 'Finalizada',
  },
];

const formularioInicial = {
  bienClave: '', // "producto-3" o "servicio-3": los ids de productos y servicios pueden repetirse
  fechaInicio: '',
  fechaFin: '',
  precioOferta: '',
};

const obtenerFechaLocal = () => {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
};

const formatearFecha = (fecha) => {
  if (!fecha) return '';

  const [anio, mes, dia] = fecha.split('-');

  return `${dia}/${mes}/${anio}`;
};

const claveBien = (bien) => `${bien.tipo}-${bien.id}`;

const ETIQUETA_TIPO = { producto: 'Producto', servicio: 'Servicio' };

export default function OfertasPage() {
  const [emprendedorId, setEmprendedorId] = useState(null);
  const [ofertas, setOfertas] = useState([]);
  const [bienes, setBienes] = useState([]); // productos y servicios que pueden recibir una oferta

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const [filtro, setFiltro] = useState('todas');

  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [ofertaEditando, setOfertaEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioInicial);

  const [ofertaAEliminar, setOfertaAEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);

  const cargarDatos = useCallback(async () => {
    try {
      setCargando(true);
      setError('');

      const empresa = await getEmpresa();
      const idEmpresa = empresa.id;

      setEmprendedorId(idEmpresa);

      const [ofertasObtenidas, productosObtenidos, serviciosObtenidos] = await Promise.all([
        obtenerOfertas(idEmpresa),
        obtenerProductosParaOferta(idEmpresa),
        obtenerServiciosParaOferta(),
      ]);

      setOfertas(ofertasObtenidas);
      setBienes([...productosObtenidos, ...serviciosObtenidos]);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las ofertas.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const abrirCrear = () => {
    setOfertaEditando(null);
    setFormulario(formularioInicial);
    setError('');
    setDialogoAbierto(true);
  };

  const abrirEditar = (item) => {
    setOfertaEditando(item);

    setFormulario({
      bienClave: claveBien(item),
      fechaInicio: item.oferta.fechaInicio,
      fechaFin: item.oferta.fechaFin,
      precioOferta: String(item.oferta.precioOferta),
    });

    setError('');
    setDialogoAbierto(true);
  };

  const cerrarDialogo = () => {
    if (guardando) return;

    setDialogoAbierto(false);
    setOfertaEditando(null);
    setFormulario(formularioInicial);
    setError('');
  };

  // DELETE /api/ofertas/:id (204 sin cuerpo)
  const confirmarEliminar = async () => {
    try {
      setEliminando(true);
      setError('');

      await apiFetch(`/ofertas/${ofertaAEliminar.oferta.id}`, {
        method: 'DELETE',
      });

      setOfertaAEliminar(null);
      setDialogoAbierto(false);
      setOfertaEditando(null);
      setFormulario(formularioInicial);
      await cargarDatos();
    } catch (err) {
      setOfertaAEliminar(null);
      setError(err.message || 'No se pudo eliminar la oferta.');
    } finally {
      setEliminando(false);
    }
  };

  const manejarCambio = (evento) => {
    const { name, value } = evento.target;

    setFormulario((actual) => ({
      ...actual,
      [name]: value,
    }));
  };

  const bienSeleccionado = bienes.find(
    (bien) => claveBien(bien) === formulario.bienClave
  );

  const guardarOferta = async (evento) => {
    evento.preventDefault();

    if (!emprendedorId) {
      setError('No se pudo identificar la empresa.');
      return;
    }

    const hoy = obtenerFechaLocal();

    

if (!ofertaEditando && formulario.fechaInicio < hoy) {
  setError('La fecha de inicio no puede ser anterior al día de hoy.');
  return;
}

if (formulario.fechaFin < formulario.fechaInicio) {
  setError('La fecha de término no puede ser anterior a la fecha de inicio.');
  return;
}

    try {
      setGuardando(true);
      setError('');

      const datosOferta = {
        fechaInicio: formulario.fechaInicio,
        fechaFin: formulario.fechaFin,
        precioOferta: formulario.precioOferta,
      };

      if (ofertaEditando) {
        await actualizarOferta(
          emprendedorId,
          ofertaEditando.oferta.id,
          datosOferta
        );
      } else {
        if (!bienSeleccionado) {
          throw new Error('Selecciona un producto o un servicio.');
        }

        await crearOferta(
          emprendedorId,
          bienSeleccionado.tipo,
          bienSeleccionado.id,
          datosOferta
        );
      }

      setDialogoAbierto(false);
      setOfertaEditando(null);
      setFormulario(formularioInicial);

      await cargarDatos();
    } catch (err) {
      setError(err.message || 'No se pudo guardar la oferta.');
    } finally {
      setGuardando(false);
    }
  };

  const bienesDisponibles = bienes.filter(
    (bien) =>
      !bien.oferta ||
      (ofertaEditando && claveBien(bien) === claveBien(ofertaEditando))
  );

  const filtroActual = FILTROS.find((f) => f.valor === filtro);
  const ofertasVisibles = ofertas.filter(filtroActual.coincide);

  if (cargando) {
    return (
      <Pantalla>
        <Stack
          spacing={2}
          role="status"
          sx={{ alignItems: 'center', py: 6 }}
        >
          <CircularProgress sx={{ color: 'white' }} />
          <Typography sx={{ color: 'white' }}>
            Cargando ofertas...
          </Typography>
        </Stack>
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      {/* Con ofertas ya registradas, el botón para crear va arriba a la derecha.
          Sin ofertas se muestra el botón central "Crear mi primera oferta". */}
      <EncabezadoPagina
        titulo="Mis Ofertas"
        accion={
          ofertas.length > 0 ? (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={abrirCrear}
            >
              Crear oferta
            </Button>
          ) : undefined
        }
      />

      {/* Descripción en blanco y con letra más grande */}
      <Typography
        sx={{
          color: '#FFFFFF',
          fontSize: '22px',
          mb: 2,
        }}
      >
        Administra los descuentos y la vigencia de tus productos y servicios.
      </Typography>

      {error && !dialogoAbierto && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {ofertas.length === 0 ? (
        <Paper sx={{ p: 4 }}>
          <Stack
            spacing={1.5}
            sx={{ alignItems: 'center', textAlign: 'center' }}
          >
            <LocalOfferOutlinedIcon
              sx={{ fontSize: 48, color: '#3026A6' }}
            />

            <Typography variant="h6" fontWeight={600}>
              Todavía no tienes ofertas
            </Typography>

            <Typography variant="body2" color="text.secondary">
              Crea una oferta temporal para uno de tus productos o servicios.
            </Typography>

            {/* Se conserva el botón central */}
            <Button variant="contained" onClick={abrirCrear}>
              Crear mi primera oferta
            </Button>
          </Stack>
        </Paper>
      ) : (
        <>
          <Tabs
            value={filtro}
            onChange={(_, valor) => setFiltro(valor)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Filtrar ofertas por estado"
            slotProps={{ indicator: { sx: { display: 'none' } } }}
            sx={{ mb: 2 }}
          >
            {FILTROS.map((f) => (
              <Tab
                key={f.valor}
                value={f.valor}
                label={`${f.etiqueta} (${ofertas.filter(f.coincide).length})`}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  minHeight: 36,
                  mr: 1,
                  borderRadius: 999,
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  '&.Mui-selected': {
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                  },
                }}
              />
            ))}
          </Tabs>

          <Stack spacing={2}>
            {ofertasVisibles.map((producto) => (
              <Paper
                key={producto.oferta.id ?? producto.id}
                elevation={1}
                sx={{
                  p: 2.5,
                  borderRadius: 1.5,
                  display: 'flex',
                  flexDirection: { xs: 'column', md: 'row' },
                  justifyContent: 'space-between',
                  alignItems: { xs: 'stretch', md: 'center' },
                  gap: 2,
                }}
              >
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  <Box
                    sx={{
                      width: 76,
                      height: 76,
                      borderRadius: 2,
                      backgroundColor: '#E8F2FF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <LocalOfferOutlinedIcon
                      sx={{ fontSize: 38, color: '#62A7F5' }}
                    />
                  </Box>

                  <Box>
                    <Typography variant="h6" fontWeight={600}>
                      {producto.nombre}
                    </Typography>

                    <Typography color="text.secondary">
                      Precio normal: {formatoPrecio(producto.precio)}
                    </Typography>

                    <Typography color="success.main" fontWeight={700}>
                      Precio oferta:{' '}
                      {formatoPrecio(producto.oferta.precioOferta)}
                    </Typography>

                    <Typography color="text.secondary" variant="body2">
                      Desde: {formatearFecha(producto.oferta.fechaInicio)} · Hasta:{' '}
                      {formatearFecha(producto.oferta.fechaFin)}
                    </Typography>
                  </Box>
                </Stack>

                <Stack
                  direction="row"
                  spacing={1}
                  sx={{
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    flexWrap: 'wrap',
                  }}
                >
                  <Chip
                    label={ETIQUETA_TIPO[producto.tipo] ?? 'Producto'}
                    variant="outlined"
                    size="small"
                  />

                  <Chip
                    label={producto.estadoOferta}
                    color={estadoColor(producto.estadoOferta)}
                    size="small"
                  />

                  <Button
                    variant="outlined"
                    startIcon={<EditOutlinedIcon />}
                    disabled={producto.estadoOferta === 'Finalizada'}
                    onClick={() => abrirEditar(producto)}
                  >
                    Editar
                  </Button>
                </Stack>
              </Paper>
            ))}

            {ofertasVisibles.length === 0 && (
              <Alert severity="info">
                No tienes ofertas{' '}
                {filtro === 'Activa'
                  ? 'activas'
                  : filtro === 'Programada'
                    ? 'programadas'
                    : 'finalizadas'}{' '}
                por ahora.
              </Alert>
            )}
          </Stack>

          <Typography variant="body2" sx={{ color: 'white', mt: 2 }}>
            Mostrando {ofertasVisibles.length} de {ofertas.length}{' '}
            {ofertas.length === 1 ? 'oferta' : 'ofertas'} · Precios en pesos
            chilenos (CLP)
          </Typography>
        </>
      )}

      <Dialog
        open={dialogoAbierto}
        onClose={cerrarDialogo}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={guardarOferta}>
          <DialogTitle
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
            }}
          >
            {ofertaEditando ? 'Editar oferta' : 'Crear oferta temporal'}

            {ofertaEditando && (
              <Button
                variant="outlined"
                color="error"
                size="small"
                disabled={guardando}
                onClick={() => setOfertaAEliminar(ofertaEditando)}
              >
                Eliminar
              </Button>
            )}
          </DialogTitle>

          <DialogContent>
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              {error && (
                <Alert severity="error">
                  {error}
                </Alert>
              )}

              <TextField
                select
                fullWidth
                label="Producto o servicio"
                name="bienClave"
                value={formulario.bienClave}
                helperText={
                  !ofertaEditando && bienesDisponibles.length === 0
                    ? 'No tienes productos ni servicios activos sin oferta.'
                    : undefined
                }
                onChange={manejarCambio}
                disabled={Boolean(ofertaEditando)}
                required
              >
                {bienesDisponibles.map((bien) => (
                  <MenuItem key={claveBien(bien)} value={claveBien(bien)}>
                    {bien.nombre} ({ETIQUETA_TIPO[bien.tipo]}) — {formatoPrecio(bien.precio)}
                  </MenuItem>
                ))}
              </TextField>

              {bienSeleccionado && (
                <Alert severity="info">
                  Precio normal del {bienSeleccionado.tipo}:{' '}
                  <strong>
                    {formatoPrecio(bienSeleccionado.precio)}
                  </strong>
                </Alert>
              )}

              <TextField
                fullWidth
                type="number"
                label="Precio de oferta"
                name="precioOferta"
                value={formulario.precioOferta}
                onChange={manejarCambio}
                inputProps={{ min: 1, step: 1 }}
                required
              />

            <TextField
  fullWidth
  type="date"
  label="Fecha de inicio"
  name="fechaInicio"
  value={formulario.fechaInicio}
  onChange={manejarCambio}
  InputLabelProps={{ shrink: true }}
  inputProps={{
    min: ofertaEditando ? undefined : obtenerFechaLocal(),
  }}
  required
/>

              <TextField
                fullWidth
                type="date"
                label="Fecha de término"
                name="fechaFin"
                value={formulario.fechaFin}
                onChange={manejarCambio}
                InputLabelProps={{ shrink: true }}
                inputProps={{
                  min: formulario.fechaInicio || '0001-01-01',
                  max: '9999-12-31',
                }}
                required
              />
            </Stack>
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={cerrarDialogo} disabled={guardando}>
              Cancelar
            </Button>

            <Button
              type="submit"
              variant="contained"
              disabled={guardando}
              sx={{
                backgroundColor: '#3026A6',
                '&:hover': { backgroundColor: '#241d82' },
              }}
            >
              {guardando ? 'Guardando...' : 'Guardar oferta'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog
        open={Boolean(ofertaAEliminar)}
        onClose={() => !eliminando && setOfertaAEliminar(null)}
      >
        <DialogTitle>¿Eliminar esta oferta?</DialogTitle>

        <DialogContent>
          <Typography>
            Se eliminará la oferta de &quot;{ofertaAEliminar?.nombre}&quot; y
            volverá a su precio normal. Esta acción no se puede deshacer.
          </Typography>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOfertaAEliminar(null)} disabled={eliminando}>
            Cancelar
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={confirmarEliminar}
            disabled={eliminando}
          >
            {eliminando ? 'Eliminando...' : 'Eliminar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Pantalla>
  );
}
