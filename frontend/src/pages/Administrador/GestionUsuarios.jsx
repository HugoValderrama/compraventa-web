
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';


import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  InputAdornment,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';

import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/Delete';
import PeopleIcon from '@mui/icons-material/People';
import PersonIcon from '@mui/icons-material/Person';
import StorefrontIcon from '@mui/icons-material/Storefront';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';

import MenuAdmin from '../../components/molecules/MenuAdmin';
import { useAuth } from '../../context/AuthContext';
import logo from '../../assets/logo.png';

import { validarRun } from '../../utils/validarRun.js';

import {
  getUsuariosAdmin,
  getUsuarioAdmin,
  crearUsuarioAdmin,
  actualizarUsuarioAdmin,
  eliminarUsuarioAdmin,
} from '../../services/api';

const MORADO = '#3026A6';
const AZUL = '#0095FF';

const formularioInicial = {
  run: '',
  nombre1: '',
  nombre2: '',
  apellido1: '',
  apellido2: '',
  correos: [''],
  telefonos: [''],
  fechaNacimiento: '',
  fechaRegistro: '',
  clave: '',
  confirmarClave: '',
  tipo: 'Cliente',
};

const estiloTarjeta = {
  p: 2.5,
  borderRadius: 3,
  backgroundColor: '#FFFFFF',
  boxShadow: '0 3px 12px rgba(0,0,0,0.08)',
};

const estiloBoton = {
  backgroundColor: AZUL,
  borderRadius: 2,
  px: 2.5,
  py: 1,
  fontWeight: 700,
  textTransform: 'none',
  '&:hover': {
    backgroundColor: '#0078D4',
  },
};

function nombreCompleto(usuario) {
  return [
    usuario.nombre1,
    usuario.nombre2,
    usuario.apellido1,
    usuario.apellido2,
  ].filter(Boolean).join(' ');
}

function tipoUsuario(usuario) {
  if (usuario.esCliente && usuario.esEmprendedor) {
    return 'Cliente y Emprendedor';
  }

  return usuario.esEmprendedor
    ? 'Emprendedor'
    : 'Cliente';
}

function normalizarRun(run) {
  return run.replace(/\./g, '').trim().toUpperCase();
}

function normalizarTelefono(telefono) {
  const limpio = telefono.replace(/[\s-]/g, '');

  if (/^9\d{8}$/.test(limpio)) {
    return `+56${limpio}`;
  }

  if (/^\d{8}$/.test(limpio)) {
    return `+569${limpio}`;
  }

  return limpio;
}

function fechaMaxima() {
  const fecha = new Date();
  fecha.setFullYear(fecha.getFullYear() - 18);

  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

function formatearFecha(fecha) {
  if (!fecha) return '—';

  const [anio, mes, dia] = fecha.slice(0, 10).split('-');

  return `${dia}/${mes}/${anio}`;
}

function formularioDesdeUsuario(usuario) {
  return {
    run: usuario.run ?? '',
    nombre1: usuario.nombre1 ?? '',
    nombre2: usuario.nombre2 ?? '',
    apellido1: usuario.apellido1 ?? '',
    apellido2: usuario.apellido2 ?? '',
    correos: usuario.correos?.length
      ? [...usuario.correos]
      : [''],
    telefonos: usuario.telefonos?.length
      ? [...usuario.telefonos]
      : [''],
    fechaNacimiento: usuario.fechaNacimiento?.slice(0, 10) ?? '',
    fechaRegistro: usuario.fechaRegistro ?? '',
    clave: '',
    confirmarClave: '',
    tipo: tipoUsuario(usuario),
  };
}

export default function GestionUsuarios() {
  const navigate = useNavigate();
  const { cerrarSesion } = useAuth();

  const [usuarios, setUsuarios] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('Todos');

  const [pagina, setPagina] = useState(0);
  const [filasPorPagina, setFilasPorPagina] = useState(10);

  const [anclaPerfil, setAnclaPerfil] = useState(null);

  const [cargando, setCargando] = useState(true);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState('');

  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [dialogoEliminar, setDialogoEliminar] = useState(false);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);

  const [modo, setModo] = useState('crear');
  const [formulario, setFormulario] = useState(formularioInicial);
  const [errores, setErrores] = useState({});
  const [errorDialogo, setErrorDialogo] = useState('');
  const [mostrarClave, setMostrarClave] = useState(false);
const [mostrarConfirmarClave, setMostrarConfirmarClave] = useState(false);

  const [mensaje, setMensaje] = useState({
    texto: '',
    severidad: 'success',
  });

  const ocupado = cargando || cargandoDetalle || guardando;
  const soloLectura = modo === 'ver';

  const notificar = (texto, severidad = 'success') => {
    setMensaje({ texto, severidad });
  };

  const cargarUsuarios = async () => {
    setCargando(true);
    setErrorCarga('');

    try {
      const respuesta = await getUsuariosAdmin();

      if (!Array.isArray(respuesta)) {
        throw new Error('La respuesta de usuarios no es válida.');
      }

      setUsuarios(respuesta);
    } catch (error) {
      setErrorCarga(
        error.message || 'No se pudieron cargar los usuarios.'
      );
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const handleCerrarSesion = () => {
    setAnclaPerfil(null);
    cerrarSesion();
    navigate('/');
  };

  const irA = (destino) => {
    setAnclaPerfil(null);
    navigate(destino);
  };

  const totalClientes = usuarios.filter(
    (usuario) => usuario.esCliente
  ).length;

  const totalEmprendedores = usuarios.filter(
    (usuario) => usuario.esEmprendedor
  ).length;

  const usuariosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return usuarios.filter((usuario) => {
      const coincideFiltro =
        filtro === 'Todos' ||
        (filtro === 'Cliente' && usuario.esCliente) ||
        (filtro === 'Emprendedor' && usuario.esEmprendedor);

      const coincideBusqueda =
        nombreCompleto(usuario).toLowerCase().includes(texto) ||
        usuario.run.toLowerCase().includes(texto) ||
        usuario.run.toLowerCase().includes(texto.replace(/\./g, '')) ||
        (usuario.correos ?? []).some(
          (correo) => correo.toLowerCase().includes(texto)
        );

      return coincideFiltro && coincideBusqueda;
    });
  }, [usuarios, filtro, busqueda]);

  const paginaActual = Math.min(
    pagina,
    Math.max(
      0,
      Math.ceil(usuariosFiltrados.length / filasPorPagina) - 1
    )
  );

  const usuariosVisibles = usuariosFiltrados.slice(
    paginaActual * filasPorPagina,
    paginaActual * filasPorPagina + filasPorPagina
  );

  const abrirCrear = () => {
    setModo('crear');
    setMostrarClave(false);
setMostrarConfirmarClave(false);

    setFormulario({
      ...formularioInicial,
      correos: [''],
      telefonos: [''],
    });

    setUsuarioSeleccionado(null);
    setErrores({});
    setErrorDialogo('');
    setDialogoAbierto(true);
  };

  const abrirDetalle = async (usuario, nuevoModo) => {
    if (ocupado) return;

    setCargandoDetalle(true);
    setErrores({});
    setErrorDialogo('');

    try {
      const detalle = await getUsuarioAdmin(usuario.run);

      setModo(nuevoModo);
      setUsuarioSeleccionado(detalle);
      setFormulario(formularioDesdeUsuario(detalle));
      setDialogoAbierto(true);
    } catch (error) {
      notificar(
        error.message || 'No se pudo obtener el usuario.',
        'error'
      );
    } finally {
      setCargandoDetalle(false);
    }
  };

  const cerrarDialogo = () => {
    if (guardando) return;

    setDialogoAbierto(false);
    setErrores({});
    setErrorDialogo('');

    setFormulario({
      ...formularioInicial,
      correos: [''],
      telefonos: [''],
    });
  };

  const cambiarCampo = (campo, valor) => {
    setFormulario((actual) => ({
      ...actual,
      [campo]: valor,
    }));

    setErrores((actual) => ({
      ...actual,
      [campo]: '',
    }));

    setErrorDialogo('');
  };

  const cambiarRun = (entrada) => {
    const limpio = entrada
      .toUpperCase()
      .replace(/[^0-9K]/g, '');

    if (limpio.length > 9) return;

    if (limpio.includes('K') && !/^\d{7,8}K$/.test(limpio)) {
      return;
    }

    if (limpio.length <= 1) {
      cambiarCampo('run', limpio);
      return;
    }

    const cuerpo = limpio.slice(0, -1);
    const dv = limpio.slice(-1);

    cambiarCampo('run', `${cuerpo}-${dv}`);
  };

  const cambiarContacto = (campo, indice, valor) => {
    const lista = [...formulario[campo]];
    lista[indice] = valor;

    cambiarCampo(campo, lista);
  };

  const agregarContacto = (campo) => {
    cambiarCampo(campo, [...formulario[campo], '']);
  };

  const quitarContacto = (campo, indice) => {
    if (formulario[campo].length <= 1) return;

    cambiarCampo(
      campo,
      formulario[campo].filter((_, i) => i !== indice)
    );
  };

  const validarFormulario = () => {
    const nuevosErrores = {};

    const camposNombre = [
      ['nombre1', 'Primer nombre', true],
      ['nombre2', 'Segundo nombre', false],
      ['apellido1', 'Primer apellido', true],
      ['apellido2', 'Segundo apellido', false],
    ];

    camposNombre.forEach(([campo, etiqueta, obligatorio]) => {
      const valor = formulario[campo];

      if (!valor.trim()) {
        if (obligatorio || valor.length > 0) {
          nuevosErrores[campo] = `${etiqueta} no válido.`;
        }

        return;
      }

      if (
        valor !== valor.trim() ||
        valor.length > 20 ||
        !/^[\p{L}]+(?:[ '\-][\p{L}]+)*$/u.test(valor)
      ) {
        nuevosErrores[campo] =
          'Solo letras y separadores válidos. Máximo 20 caracteres.';
      }
    });

    if (modo === 'crear' && !validarRun(normalizarRun(formulario.run))) {
      nuevosErrores.run = 'El RUN ingresado no es válido.';
    }

    if (
      !formulario.fechaNacimiento ||
      formulario.fechaNacimiento < '1940-01-01' ||
      formulario.fechaNacimiento > fechaMaxima()
    ) {
      nuevosErrores.fechaNacimiento =
        'Ingresa una fecha válida. El usuario debe ser mayor de edad.';
    }

    const correos = formulario.correos.map(
      (correo) => correo.trim().toLowerCase()
    );

    if (
      correos.length === 0 ||
      correos.some(
        (correo) =>
          correo.length > 50 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)
      )
    ) {
      nuevosErrores.correos =
        'Ingresa correos válidos de máximo 50 caracteres.';
    } else if (new Set(correos).size !== correos.length) {
      nuevosErrores.correos = 'No puedes repetir correos.';
    }

    const telefonos = formulario.telefonos.map(normalizarTelefono);

    if (
      telefonos.length === 0 ||
      telefonos.some((telefono) => !/^\+569\d{8}$/.test(telefono))
    ) {
      nuevosErrores.telefonos =
        'Ingresa teléfonos móviles chilenos válidos.';
    } else if (new Set(telefonos).size !== telefonos.length) {
      nuevosErrores.telefonos = 'No puedes repetir teléfonos.';
    }

    if (modo === 'crear') {
      if (
        formulario.clave.length < 8 ||
        !/[A-Za-z]/.test(formulario.clave) ||
        !/\d/.test(formulario.clave) ||
        new TextEncoder().encode(formulario.clave).length > 72
      ) {
        nuevosErrores.clave =
          'Mínimo 8 caracteres, una letra y un número. Máximo 72 bytes.';
      }

      if (
        !formulario.confirmarClave ||
        formulario.clave !== formulario.confirmarClave
      ) {
        nuevosErrores.confirmarClave =
          'Las contraseñas no coinciden.';
      }

      if (!['Cliente', 'Emprendedor'].includes(formulario.tipo)) {
        nuevosErrores.tipo = 'Selecciona un tipo de usuario válido.';
      }
    }

    setErrores(nuevosErrores);

    return Object.keys(nuevosErrores).length === 0;
  };

  const guardarUsuario = async (evento) => {
    evento.preventDefault();

    if (guardando || soloLectura) return;

    setErrorDialogo('');

    if (!validarFormulario()) return;

    const datosPersonales = {
      nombre1: formulario.nombre1.trim(),
      nombre2: formulario.nombre2.trim() || null,
      apellido1: formulario.apellido1.trim(),
      apellido2: formulario.apellido2.trim() || null,
    };

    const correos = formulario.correos.map(
      (correo) => correo.trim().toLowerCase()
    );

    const telefonos = formulario.telefonos.map(normalizarTelefono);

    setGuardando(true);

    try {
      let resultado;

      if (modo === 'crear') {
        const datos = {
          ...datosPersonales,
          run: normalizarRun(formulario.run),
          correo: correos[0],
          telefono: telefonos[0].replace(/^\+569/, ''),
          fechanac: formulario.fechaNacimiento,
          clave: formulario.clave,
          confirmarClave: formulario.confirmarClave,
          rol: formulario.tipo,
        };

        resultado = await crearUsuarioAdmin(datos);
      } else {
        const datos = {
          ...datosPersonales,
          fechaNacimiento: formulario.fechaNacimiento,
          correos,
          telefonos,
        };

        resultado = await actualizarUsuarioAdmin(
          usuarioSeleccionado.run,
          datos
        );
      }

      if (resultado?.run) {
        setUsuarios((actuales) => {
          const lista = modo === 'crear'
            ? [...actuales, resultado]
            : actuales.map((usuario) =>
                usuario.run === resultado.run
                  ? resultado
                  : usuario
              );

          return lista.sort((a, b) =>
            nombreCompleto(a).localeCompare(nombreCompleto(b), 'es')
          );
        });
      }

      setDialogoAbierto(false);

      setFormulario({
        ...formularioInicial,
        correos: [''],
        telefonos: [''],
      });

      notificar(
        modo === 'crear'
          ? 'Usuario creado correctamente.'
          : 'Usuario actualizado correctamente.'
      );

      await cargarUsuarios();
    } catch (error) {
      setErrorDialogo(
        error.message || 'No se pudo guardar el usuario.'
      );
    } finally {
      setGuardando(false);
    }
  };

  const abrirEliminar = (usuario) => {
    setUsuarioSeleccionado(usuario);
    setErrorDialogo('');
    setDialogoEliminar(true);
  };

  const eliminarUsuario = async () => {
    if (!usuarioSeleccionado || guardando) return;

    setGuardando(true);
    setErrorDialogo('');

    try {
      await eliminarUsuarioAdmin(usuarioSeleccionado.run);

      setUsuarios((actuales) =>
        actuales.filter(
          (usuario) => usuario.run !== usuarioSeleccionado.run
        )
      );

      setDialogoEliminar(false);
      setUsuarioSeleccionado(null);

      notificar('Usuario eliminado correctamente.');

      await cargarUsuarios();
    } catch (error) {
      setErrorDialogo(
        error.message || 'No se pudo eliminar el usuario.'
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      {/* BARRA SUPERIOR */}
      <Box
        sx={{
          width: '100%',
          height: 74,
          backgroundColor: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: { xs: 2, md: 3 },
          boxSizing: 'border-box',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={2}>
          <Box
            component="img"
            src={logo}
            alt="Logo Ulagito Libre"
            sx={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              objectFit: 'cover',
            }}
          />

          <IconButton
            onClick={() => navigate(-1)}
            sx={{ color: '#111111' }}
            aria-label="Volver"
          >
            <ArrowBackIcon sx={{ fontSize: 28 }} />
          </IconButton>

          <Typography
            sx={{
              color: '#111111',
              fontSize: { xs: 17, md: 23 },
              fontWeight: 700,
            }}
          >
            Gestión de Usuarios
          </Typography>
        </Stack>

        <Button
          onClick={(e) => setAnclaPerfil(e.currentTarget)}
          startIcon={<AccountCircleOutlinedIcon />}
          sx={{
            color: '#111111',
            textTransform: 'none',
            fontWeight: 500,
            fontSize: 16,
          }}
        >
          Mi perfil
        </Button>

        <MenuAdmin
          anchorEl={anclaPerfil}
          onClose={() => setAnclaPerfil(null)}
          onNavegar={irA}
          onCerrarSesion={handleCerrarSesion}
        />
      </Box>

      {/* CONTENIDO PRINCIPAL */}
      <Box
        sx={{
          width: '100%',
          minHeight: '100vh',
          backgroundColor: MORADO,
          px: { xs: 2, md: 4 },
          py: 3,
          boxSizing: 'border-box',
        }}
      >
        <Box sx={{ maxWidth: 1360, mx: 'auto' }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
            sx={{ mb: 3 }}
          >
            <Typography
              variant="h4"
              sx={{
                color: '#FFFFFF',
                fontWeight: 800,
                fontSize: { xs: 27, md: 34 },
              }}
            >
              Gestión de Usuarios
            </Typography>

            <Chip
              label="Administración de usuarios"
              sx={{
                backgroundColor: '#FFFFFF',
                color: AZUL,
                fontWeight: 600,
                borderRadius: 5,
              }}
            />
          </Stack>

          <Typography
            sx={{
              color: '#FFFFFF',
              mb: 2.5,
              fontSize: 14,
            }}
          >
            Administra los clientes y emprendedores registrados
            en la plataforma.
          </Typography>

          {mensaje.texto && (
            <Alert
              severity={mensaje.severidad}
              sx={{ mb: 2.5 }}
              onClose={() => setMensaje({
                texto: '',
                severidad: 'success',
              })}
            >
              {mensaje.texto}
            </Alert>
          )}

          {errorCarga && (
            <Alert
              severity="error"
              sx={{ mb: 2.5 }}
              action={
                <Button
                  color="inherit"
                  onClick={cargarUsuarios}
                  disabled={ocupado}
                >
                  Reintentar
                </Button>
              }
            >
              {errorCarga}
            </Alert>
          )}

          {/* TARJETAS DE RESUMEN */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(3, 1fr)',
              },
              gap: 2,
              mb: 3,
            }}
          >
            {[
              {
                titulo: 'Total de usuarios',
                valor: usuarios.length,
                Icono: PeopleIcon,
                color: MORADO,
              },
              {
                titulo: 'Clientes',
                valor: totalClientes,
                Icono: PersonIcon,
                color: AZUL,
              },
              {
                titulo: 'Emprendedores',
                valor: totalEmprendedores,
                Icono: StorefrontIcon,
                color: AZUL,
              },
            ].map(({ titulo, valor, Icono, color }) => (
              <Paper key={titulo} sx={estiloTarjeta}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Icono sx={{ fontSize: 40, color }} />

                  <Box>
                    <Typography color="text.secondary" variant="body2">
                      {titulo}
                    </Typography>

                    <Typography
                      variant="h4"
                      fontWeight={800}
                      color={MORADO}
                    >
                      {cargando || errorCarga ? '—' : valor}
                    </Typography>
                  </Box>
                </Stack>
              </Paper>
            ))}
          </Box>

          {/* TABLA */}
          <Paper
            sx={{
              borderRadius: 3,
              overflow: 'hidden',
              boxShadow: '0 3px 12px rgba(0,0,0,0.10)',
            }}
          >
            <Box sx={{ p: { xs: 2, md: 3 } }}>
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'stretch', md: 'center' }}
                spacing={2}
                sx={{ mb: 2.5 }}
              >
                <Typography variant="h6" fontWeight={800}>
                  Usuarios registrados
                </Typography>

                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={abrirCrear}
                  disabled={ocupado || Boolean(errorCarga)}
                  sx={estiloBoton}
                >
                  Crear usuario
                </Button>
              </Stack>

              <TextField
                fullWidth
                placeholder="Buscar por nombre, RUN o correo..."
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setPagina(0);
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <SearchIcon
                        sx={{ mr: 1, color: 'text.secondary' }}
                      />
                    ),
                  },
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                    backgroundColor: '#FFFFFF',
                  },
                }}
              />
            </Box>

            <Tabs
              value={filtro}
              onChange={(_, valor) => {
                setFiltro(valor);
                setPagina(0);
              }}
              variant="scrollable"
              scrollButtons="auto"
              sx={{
                px: 2,
                borderBottom: '1px solid #E5E7EB',
                '& .MuiTabs-indicator': {
                  backgroundColor: MORADO,
                  height: 3,
                },
                '& .MuiTab-root': {
                  textTransform: 'none',
                  fontWeight: 600,
                },
                '& .Mui-selected': {
                  color: MORADO,
                },
              }}
            >
              <Tab label="Todos" value="Todos" />
              <Tab label="Clientes" value="Cliente" />
              <Tab label="Emprendedores" value="Emprendedor" />
            </Tabs>

            {cargandoDetalle && (
              <Alert severity="info">
                Cargando información del usuario...
              </Alert>
            )}

            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table sx={{ minWidth: 750 }}>
                <TableHead>
                  <TableRow sx={{ backgroundColor: '#F5F6FA' }}>
                    <TableCell sx={{ fontWeight: 800 }}>
                      Nombre
                    </TableCell>

                    <TableCell sx={{ fontWeight: 800 }}>
                      RUN
                    </TableCell>

                    <TableCell sx={{ fontWeight: 800 }}>
                      Correo electrónico
                    </TableCell>

                    <TableCell sx={{ fontWeight: 800 }}>
                      Tipo de usuario
                    </TableCell>

                    <TableCell align="center" sx={{ fontWeight: 800 }}>
                      Acciones
                    </TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {cargando ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 5 }}>
                        <CircularProgress />
                        <Typography sx={{ mt: 2 }}>
                          Cargando usuarios...
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : errorCarga ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        No se pudieron cargar los usuarios.
                      </TableCell>
                    </TableRow>
                  ) : (
                    usuariosVisibles.map((usuario) => (
                      <TableRow key={usuario.run} hover>
                        <TableCell sx={{ fontWeight: 600 }}>
                          {nombreCompleto(usuario)}
                        </TableCell>

                        <TableCell>{usuario.run}</TableCell>

                        <TableCell>
                          {usuario.correos?.[0] ?? '—'}
                        </TableCell>

                        <TableCell>
                          <Stack
                            direction="row"
                            spacing={0.5}
                            useFlexGap
                            flexWrap="wrap"
                          >
                            {usuario.esCliente && (
                              <Chip
                                label="Cliente"
                                size="small"
                                sx={{
                                  fontWeight: 600,
                                  backgroundColor: '#E4F2FF',
                                  color: '#0875C9',
                                }}
                              />
                            )}

                            {usuario.esEmprendedor && (
                              <Chip
                                label="Emprendedor"
                                size="small"
                                sx={{
                                  fontWeight: 600,
                                  backgroundColor: '#E6F5EB',
                                  color: '#218344',
                                }}
                              />
                            )}
                          </Stack>
                        </TableCell>

                        <TableCell align="center">
                          <Stack
                            direction="row"
                            justifyContent="center"
                            spacing={0.5}
                          >
                            <IconButton
                              color="primary"
                              disabled={ocupado}
                              onClick={() => abrirDetalle(usuario, 'ver')}
                              title="Ver usuario"
                              aria-label="Ver usuario"
                            >
                              <VisibilityOutlinedIcon />
                            </IconButton>

                            <IconButton
                              color="primary"
                              disabled={ocupado}
                              onClick={() => abrirDetalle(usuario, 'editar')}
                              title="Editar usuario"
                              aria-label="Editar usuario"
                            >
                              <EditOutlinedIcon />
                            </IconButton>

                            <IconButton
                              color="error"
                              disabled={ocupado}
                              onClick={() => abrirEliminar(usuario)}
                              title="Eliminar usuario"
                              aria-label="Eliminar usuario"
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))
                  )}

                  {!cargando &&
                    !errorCarga &&
                    usuariosFiltrados.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          align="center"
                          sx={{ py: 5 }}
                        >
                          <Typography color="text.secondary">
                            No se encontraron usuarios.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                </TableBody>
              </Table>
            </TableContainer>

            <TablePagination
              component="div"
              count={errorCarga ? 0 : usuariosFiltrados.length}
              page={errorCarga ? 0 : paginaActual}
              rowsPerPage={filasPorPagina}
              rowsPerPageOptions={[10, 25, 50, 100]}
              onPageChange={(_, nuevaPagina) =>
                setPagina(nuevaPagina)
              }
              onRowsPerPageChange={(e) => {
                setFilasPorPagina(Number(e.target.value));
                setPagina(0);
              }}
              labelRowsPerPage="Usuarios por página:"
              labelDisplayedRows={({ from, to, count }) =>
                `${from}-${to} de ${count}`
              }
            />
          </Paper>
        </Box>
      </Box>

      {/* DIÁLOGO CREAR / EDITAR / VER */}
      <Dialog
        open={dialogoAbierto}
        onClose={cerrarDialogo}
        fullWidth
        maxWidth="sm"
      >
        <Box component="form" onSubmit={guardarUsuario} noValidate>
          <DialogTitle sx={{ fontWeight: 800, color: MORADO }}>
            {modo === 'crear'
              ? 'Crear usuario'
              : modo === 'editar'
                ? 'Editar usuario'
                : 'Información del usuario'}
          </DialogTitle>

          <DialogContent>
            <Stack spacing={2.5} sx={{ pt: 1 }}>
              {errorDialogo && (
                <Alert severity="error">{errorDialogo}</Alert>
              )}

              <TextField
                fullWidth
                label="RUN"
                required
                value={formulario.run}
                disabled={modo !== 'crear' || guardando}
                onChange={(e) => cambiarRun(e.target.value)}
                error={Boolean(errores.run)}
                helperText={errores.run || 'Ej: 12345678-9'}
              />

              {/* NOMBRES Y APELLIDOS */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: '1fr 1fr',
                  },
                  gap: 2,
                }}
              >
                {[
                  ['nombre1', 'Primer nombre', true],
                  ['nombre2', 'Segundo nombre', false],
                  ['apellido1', 'Primer apellido', true],
                  ['apellido2', 'Segundo apellido', false],
                ].map(([campo, etiqueta, obligatorio]) => (
                  <TextField
                    key={campo}
                    label={etiqueta}
                    required={obligatorio}
                    value={formulario[campo]}
                    disabled={soloLectura || guardando}
                    onChange={(e) =>
                      cambiarCampo(campo, e.target.value)
                    }
                    error={Boolean(errores[campo])}
                    helperText={errores[campo] || ''}
                    slotProps={{
                      htmlInput: { maxLength: 20 },
                    }}
                  />
                ))}
              </Box>

              <TextField
                fullWidth
                type="date"
                label="Fecha de nacimiento"
                required
                value={formulario.fechaNacimiento}
                disabled={soloLectura || guardando}
                onChange={(e) =>
                  cambiarCampo('fechaNacimiento', e.target.value)
                }
                error={Boolean(errores.fechaNacimiento)}
                helperText={errores.fechaNacimiento || ''}
                slotProps={{
                  inputLabel: { shrink: true },
                  htmlInput: {
                    min: '1940-01-01',
                    max: fechaMaxima(),
                  },
                }}
              />

              {soloLectura && (
                <TextField
                  fullWidth
                  label="Fecha de registro"
                  value={formatearFecha(formulario.fechaRegistro)}
                  disabled
                />
              )}

              {/* CORREOS ELECTRÓNICOS */}
              <Typography fontWeight={700}>
                Correos electrónicos
              </Typography>

              {formulario.correos.map((correo, indice) => {
                const sugerencias =
                  correo && !correo.includes('@')
                    ? [
                        'gmail.com',
                        'hotmail.com',
                        'outlook.com',
                        'yahoo.com',
                      ].map((dominio) => `${correo}@${dominio}`)
                    : [];

                return (
                  <Stack
                    key={indice}
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <Autocomplete
                      freeSolo
                      fullWidth
                      options={sugerencias}
                      filterOptions={(opciones) => opciones}
                      inputValue={correo}
                      disabled={soloLectura || guardando}
                      onInputChange={(_, valor) =>
                        cambiarContacto('correos', indice, valor)
                      }
                      onChange={(_, valor) =>
                        cambiarContacto('correos', indice, valor || '')
                      }
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label={`Correo ${indice + 1}`}
                          type="email"
                          required
                          error={Boolean(errores.correos)}
                        />
                      )}
                    />

                    {modo === 'editar' &&
                      formulario.correos.length > 1 && (
                        <IconButton
                          color="error"
                          disabled={guardando}
                          onClick={() =>
                            quitarContacto('correos', indice)
                          }
                          aria-label="Quitar correo"
                        >
                          <DeleteIcon />
                        </IconButton>
                      )}
                  </Stack>
                );
              })}

              {errores.correos && (
                <Alert severity="error">{errores.correos}</Alert>
              )}

              {modo === 'editar' && (
                <Button
                  startIcon={<AddIcon />}
                  disabled={guardando}
                  onClick={() => agregarContacto('correos')}
                  sx={{ alignSelf: 'flex-start', textTransform: 'none' }}
                >
                  Agregar correo
                </Button>
              )}

              {/* TELÉFONOS */}
              <Typography fontWeight={700}>
                Teléfonos
              </Typography>

              {formulario.telefonos.map((telefono, indice) => (
                <Stack
                  key={indice}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                >
                  <TextField
                    fullWidth
                    type="tel"
                    label={`Teléfono ${indice + 1}`}
                    required
                    value={telefono}
                    disabled={soloLectura || guardando}
                    onChange={(e) =>
                      cambiarContacto('telefonos', indice, e.target.value)
                    }
                    error={Boolean(errores.telefonos)}
                    helperText="Ej: +56912345678"
                  />

                  {modo === 'editar' &&
                    formulario.telefonos.length > 1 && (
                      <IconButton
                        color="error"
                        disabled={guardando}
                        onClick={() =>
                          quitarContacto('telefonos', indice)
                        }
                        aria-label="Quitar teléfono"
                      >
                        <DeleteIcon />
                      </IconButton>
                    )}
                </Stack>
              ))}

              {errores.telefonos && (
                <Alert severity="error">{errores.telefonos}</Alert>
              )}

              {modo === 'editar' && (
                <Button
                  startIcon={<AddIcon />}
                  disabled={guardando}
                  onClick={() => agregarContacto('telefonos')}
                  sx={{ alignSelf: 'flex-start', textTransform: 'none' }}
                >
                  Agregar teléfono
                </Button>
              )}

              {/* TIPO DE USUARIO */}
              <TextField
                select
                fullWidth
                label="Tipo de usuario"
                value={formulario.tipo}
                disabled={modo !== 'crear' || guardando}
                onChange={(e) =>
                  cambiarCampo('tipo', e.target.value)
                }
                error={Boolean(errores.tipo)}
                helperText={errores.tipo || ''}
                required
              >
                <MenuItem value="Cliente">Cliente</MenuItem>

                <MenuItem value="Emprendedor">
                  Emprendedor
                </MenuItem>

                {modo !== 'crear' && (
                  <MenuItem value="Cliente y Emprendedor">
                    Cliente y Emprendedor
                  </MenuItem>
                )}
              </TextField>

              {/* CONTRASEÑAS: SOLO AL CREAR */}
{modo === 'crear' && (
  <>
    <TextField
      fullWidth
      label="Contraseña"
      type={mostrarClave ? 'text' : 'password'}
      autoComplete="new-password"
      required
      disabled={guardando}
      value={formulario.clave}
      onChange={(e) =>
        cambiarCampo('clave', e.target.value)
      }
      error={Boolean(errores.clave)}
      helperText={
        errores.clave ||
        'Mínimo 8 caracteres, una letra y un número.'
      }
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                onClick={() => setMostrarClave(!mostrarClave)}
                onMouseDown={(e) => e.preventDefault()}
                aria-label={
                  mostrarClave
                    ? 'Ocultar contraseña'
                    : 'Mostrar contraseña'
                }
                edge="end"
              >
                {mostrarClave
                  ? <VisibilityOffOutlinedIcon />
                  : <VisibilityOutlinedIcon />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />

    <TextField
      fullWidth
      label="Confirmar contraseña"
      type={mostrarConfirmarClave ? 'text' : 'password'}
      autoComplete="new-password"
      required
      disabled={guardando}
      value={formulario.confirmarClave}
      onChange={(e) =>
        cambiarCampo('confirmarClave', e.target.value)
      }
      error={Boolean(errores.confirmarClave)}
      helperText={errores.confirmarClave || ''}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                onClick={() =>
                  setMostrarConfirmarClave(!mostrarConfirmarClave)
                }
                onMouseDown={(e) => e.preventDefault()}
                aria-label={
                  mostrarConfirmarClave
                    ? 'Ocultar confirmación'
                    : 'Mostrar confirmación'
                }
                edge="end"
              >
                {mostrarConfirmarClave
                  ? <VisibilityOffOutlinedIcon />
                  : <VisibilityOutlinedIcon />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  </>
)}
            </Stack>
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button
              onClick={cerrarDialogo}
              disabled={guardando}
              sx={{
                color: '#666666',
                textTransform: 'none',
              }}
            >
              {soloLectura ? 'Cerrar' : 'Cancelar'}
            </Button>

            {!soloLectura && (
              <Button
                type="submit"
                variant="contained"
                disabled={guardando}
                sx={estiloBoton}
              >
                {guardando
                  ? 'Guardando...'
                  : modo === 'crear'
                    ? 'Crear usuario'
                    : 'Guardar cambios'}
              </Button>
            )}
          </DialogActions>
        </Box>
      </Dialog>

      {/* DIÁLOGO ELIMINAR */}
      <Dialog
        open={dialogoEliminar}
        onClose={() => {
          if (!guardando) setDialogoEliminar(false);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          Eliminar usuario
        </DialogTitle>

        <DialogContent>
          {errorDialogo && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorDialogo}
            </Alert>
          )}

          <Typography>
            ¿Estás seguro de que deseas eliminar a{' '}
            <strong>
              {usuarioSeleccionado
                ? nombreCompleto(usuarioSeleccionado)
                : ''}
            </strong>?
          </Typography>

          <Typography color="error" variant="body2" sx={{ mt: 1 }}>
            Esta acción eliminará permanentemente al usuario
            de la base de datos.
          </Typography>

          <Alert severity="warning" sx={{ mt: 2 }}>
            No se podrán eliminar usuarios que tengan operaciones
            o registros asociados que impidan su eliminación.
          </Alert>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={() => setDialogoEliminar(false)}
            disabled={guardando}
            sx={{ textTransform: 'none' }}
          >
            Cancelar
          </Button>

          <Button
            color="error"
            variant="contained"
            onClick={eliminarUsuario}
            disabled={guardando}
            sx={{
              borderRadius: 2,
              textTransform: 'none',
              fontWeight: 700,
            }}
          >
            {guardando ? 'Eliminando...' : 'Eliminar'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
