
import { useEffect, useState } from "react";

import {
  Box,
  Typography,
  Paper,
  Button,
  TextField,
  Stack,
  IconButton,
  MenuItem,
  Alert,
  Snackbar,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";

import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteIcon from "@mui/icons-material/Delete";

import TopNavBar from "../../components/organisms/TopNavBar";

import {
  getCategorias,
  crearCategoria,
  actualizarCategoria,
  eliminarCategoria,
} from "../../services/api";

const formularioVacio = {
  nombre: "",
  padreId: "",
};

// Transformar las categorías del backend
// en una lista plana para dibujar el árbol.
function aplanarCategorias(lista) {
  return lista.flatMap((categoria) => [
    {
      id: categoria.id,
      nombre: categoria.nombre,
      padreId: categoria.categoriaPadreId ?? null,
    },
    ...aplanarCategorias(categoria.subcategorias ?? []),
  ]);
}

function CategoriasPage() {
  const [categorias, setCategorias] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [expandidas, setExpandidas] = useState([]);
  const [seleccionadaId, setSeleccionadaId] = useState(null);
  const [modoNuevo, setModoNuevo] = useState(false);
  const [formulario, setFormulario] = useState(formularioVacio);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState("");
  const [errorNombre, setErrorNombre] = useState("");
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  const [aviso, setAviso] = useState({
    open: false,
    mensaje: "",
    severidad: "success",
  });

  const categoriaSeleccionada = categorias.find(
    (categoria) => categoria.id === seleccionadaId
  );

  const notificar = (mensaje, severidad = "success") => {
    setAviso({
      open: true,
      mensaje,
      severidad,
    });
  };

  const seleccionarCategoria = (categoria) => {
    setSeleccionadaId(categoria.id);
    setModoNuevo(false);
    setErrorNombre("");

    setFormulario({
      nombre: categoria.nombre,
      padreId: categoria.padreId ?? "",
    });
  };

  const limpiarFormulario = () => {
    setSeleccionadaId(null);
    setModoNuevo(false);
    setFormulario({ ...formularioVacio });
    setErrorNombre("");
  };

  // Obtener categorías reales desde el backend.
  const cargarCategorias = async (idSeleccionado = null) => {
    setCargando(true);
    setErrorCarga("");

    try {
      const respuesta = await getCategorias();

      if (!Array.isArray(respuesta)) {
        throw new Error("El servidor devolvió categorías inválidas.");
      }

      const lista = aplanarCategorias(respuesta);

      setCategorias(lista);

      setExpandidas((anteriores) => [
        ...new Set([
          ...anteriores,
          ...lista
            .filter((c) => c.padreId === null)
            .map((c) => c.id),
        ]),
      ]);

      const seleccionada =
        lista.find((c) => c.id === idSeleccionado) ??
        lista[0];

      if (seleccionada) {
        seleccionarCategoria(seleccionada);
      } else {
        limpiarFormulario();
      }
    } catch (err) {
      setErrorCarga(
        err.message || "No se pudieron cargar las categorías."
      );
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarCategorias();
  }, []);

  const nuevaCategoria = () => {
    setModoNuevo(true);
    setSeleccionadaId(null);
    setFormulario({ ...formularioVacio });
    setErrorNombre("");
  };

  const cancelar = () => {
    if (categoriaSeleccionada) {
      seleccionarCategoria(categoriaSeleccionada);
    } else if (categorias.length > 0) {
      seleccionarCategoria(categorias[0]);
    } else {
      limpiarFormulario();
    }
  };

  const validarNombre = (valor) => {
    if (!valor.trim()) {
      return "Debes ingresar un nombre para la categoría.";
    }

    if (/^\s/.test(valor)) {
      return "El nombre no puede comenzar con espacios.";
    }

    if (valor.length > 60) {
      return "El nombre no puede superar los 60 caracteres.";
    }

    return "";
  };

  const cambiarCampo = (campo, valor) => {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));

    if (campo === "nombre") {
      setErrorNombre(validarNombre(valor));
    }
  };

  // Obtener todos los descendientes de una categoría.
  const idsDescendientes = (id, visitados = new Set()) => {
    if (visitados.has(id)) return [];

    visitados.add(id);

    const hijas = categorias.filter(
      (categoria) => categoria.padreId === id
    );

    return hijas.flatMap((hija) => [
      hija.id,
      ...idsDescendientes(hija.id, visitados),
    ]);
  };

  const padresDisponibles = categorias.filter(
    (categoria) =>
      categoria.id !== seleccionadaId &&
      !(
        seleccionadaId !== null &&
        idsDescendientes(seleccionadaId).includes(categoria.id)
      )
  );

  // Crear o actualizar una categoría.
  const guardar = async () => {
    if (guardando || cargando || errorCarga) return;

    if (!modoNuevo && !categoriaSeleccionada) return;

    const error = validarNombre(formulario.nombre);

    setErrorNombre(error);

    if (error) return;

    const nombre = formulario.nombre.trim();

    const padreId =
      formulario.padreId === ""
        ? null
        : Number(formulario.padreId);

    if (
      padreId !== null &&
      !padresDisponibles.some((c) => c.id === padreId)
    ) {
      notificar("La categoría superior no es válida.", "error");
      return;
    }

    const nombreDuplicado = categorias.some(
      (categoria) =>
        categoria.id !== seleccionadaId &&
        categoria.padreId === padreId &&
        categoria.nombre.toLowerCase() === nombre.toLowerCase()
    );

    if (nombreDuplicado) {
      setErrorNombre(
        "Ya existe una categoría con ese nombre en este nivel."
      );
      return;
    }

    const datos = {
      nombre,
      categoriaPadreId: padreId,
    };

    setGuardando(true);

    try {
      const resultado = modoNuevo
        ? await crearCategoria(datos)
        : await actualizarCategoria(seleccionadaId, datos);

      if (padreId !== null) {
        setExpandidas((anteriores) => [
          ...new Set([...anteriores, padreId]),
        ]);
      }

      notificar(
        modoNuevo
          ? "Categoría creada correctamente."
          : "Cambios guardados correctamente."
      );

      await cargarCategorias(
        resultado?.id ?? seleccionadaId
      );
    } catch (err) {
      notificar(
        err.message || "No se pudo guardar la categoría.",
        "error"
      );
    } finally {
      setGuardando(false);
    }
  };

  // Eliminar categoría.
  const eliminar = async () => {
    if (!categoriaSeleccionada || guardando) return;

    setGuardando(true);

    try {
      await eliminarCategoria(categoriaSeleccionada.id);

      setConfirmarEliminar(false);

      notificar("Categoría eliminada correctamente.");

      await cargarCategorias(
        categoriaSeleccionada.padreId
      );
    } catch (err) {
      setConfirmarEliminar(false);

      notificar(
        err.message || "No se pudo eliminar la categoría.",
        "error"
      );
    } finally {
      setGuardando(false);
    }
  };

  const alternarExpansion = (id) => {
    setExpandidas((anteriores) =>
      anteriores.includes(id)
        ? anteriores.filter((actual) => actual !== id)
        : [...anteriores, id]
    );
  };

  const coincideBusqueda = (categoria) => {
    const termino = busqueda.trim().toLowerCase();

    if (!termino) return true;

    if (categoria.nombre.toLowerCase().includes(termino)) {
      return true;
    }

    return categorias.some(
      (hija) =>
        hija.padreId === categoria.id &&
        coincideBusqueda(hija)
    );
  };

  const dibujarArbol = (padreId = null, nivel = 0) => {
    return categorias
      .filter((categoria) => categoria.padreId === padreId)
      .filter(coincideBusqueda)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
      .map((categoria) => {
        const tieneHijas = categorias.some(
          (hija) => hija.padreId === categoria.id
        );

        const expandida =
          expandidas.includes(categoria.id) ||
          busqueda.trim() !== "";

        return (
          <Box key={categoria.id}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                pl: nivel * 2,
                borderRadius: "8px",
                backgroundColor:
                  seleccionadaId === categoria.id && !modoNuevo
                    ? "#EAF3FF"
                    : "transparent",
              }}
            >
              <IconButton
                size="small"
                disabled={!tieneHijas}
                onClick={() => alternarExpansion(categoria.id)}
                aria-label={
                  expandida
                    ? "Contraer categoría"
                    : "Expandir categoría"
                }
              >
                {tieneHijas ? (
                  expandida ? (
                    <ExpandMoreIcon />
                  ) : (
                    <ChevronRightIcon />
                  )
                ) : (
                  <Box sx={{ width: 24 }} />
                )}
              </IconButton>

              <Button
                disabled={guardando || cargando || Boolean(errorCarga)}
                onClick={() => seleccionarCategoria(categoria)}
                sx={{
                  flex: 1,
                  justifyContent: "flex-start",
                  textTransform: "none",
                  color: "#081A19",
                  fontWeight:
                    seleccionadaId === categoria.id ? 700 : 400,
                }}
              >
                {categoria.nombre}
              </Button>
            </Box>

            {tieneHijas &&
              expandida &&
              dibujarArbol(categoria.id, nivel + 1)}
          </Box>
        );
      });
  };

  const formularioDeshabilitado =
    guardando ||
    cargando ||
    Boolean(errorCarga) ||
    (!modoNuevo && !categoriaSeleccionada);

  return (
    <Box
      sx={{
        minHeight: "100vh",
        backgroundColor: "#3026A6",
      }}
    >
      <TopNavBar />

      <Box
        sx={{
          maxWidth: "1250px",
          mx: "auto",
          p: { xs: 2, md: 4 },
        }}
      >
        <Typography
          variant="h4"
          sx={{
            color: "#FFFFFF",
            fontWeight: "bold",
            mb: 3,
          }}
        >
          Gestión de Categorías
        </Typography>

        {errorCarga && (
          <Alert
            severity="error"
            sx={{ mb: 3 }}
            action={
              <Button
                color="inherit"
                onClick={() => cargarCategorias(seleccionadaId)}
              >
                Reintentar
              </Button>
            }
          >
            {errorCarga}
          </Alert>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "minmax(300px, 4fr) minmax(0, 6fr)",
            },
            gap: 3,
          }}
        >
          {/* TARJETA IZQUIERDA */}
          <Paper sx={{ p: 3, borderRadius: "14px" }}>
            <Stack spacing={2}>
              <Typography variant="h6" fontWeight="bold">
                Árbol de categorías
              </Typography>

              <TextField
                fullWidth
                size="small"
                placeholder="Buscar categoría..."
                value={busqueda}
                onChange={(event) =>
                  setBusqueda(event.target.value)
                }
                slotProps={{
                  input: {
                    startAdornment: (
                      <SearchIcon
                        sx={{ color: "#B5B0B0", mr: 1 }}
                      />
                    ),
                  },
                }}
              />

              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={nuevaCategoria}
                disabled={
                  guardando ||
                  cargando ||
                  Boolean(errorCarga)
                }
                sx={{
                  backgroundColor: "#62A7F5",
                  textTransform: "none",
                  fontWeight: "bold",
                }}
              >
                Nueva categoría
              </Button>

              <Box sx={{ maxHeight: 550, overflowY: "auto" }}>
                {cargando ? (
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "center",
                      py: 5,
                    }}
                  >
                    <CircularProgress />
                  </Box>
                ) : !errorCarga ? (
                  categorias.length === 0 ? (
                    <Typography color="text.secondary">
                      No hay categorías registradas.
                    </Typography>
                  ) : !categorias.some(coincideBusqueda) ? (
                    <Typography color="text.secondary">
                      No se encontraron categorías.
                    </Typography>
                  ) : (
                    dibujarArbol()
                  )
                ) : null}
              </Box>
            </Stack>
          </Paper>

          {/* TARJETA DERECHA */}
          <Paper sx={{ p: 3, borderRadius: "14px" }}>
            <Stack spacing={2.5}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <EditOutlinedIcon sx={{ color: "#3026A6" }} />

                <Typography variant="h6" fontWeight="bold">
                  {modoNuevo
                    ? "Nueva categoría"
                    : "Editar categoría"}
                </Typography>
              </Stack>

              {!modoNuevo && !categoriaSeleccionada && !cargando && (
                <Alert severity="info">
                  Selecciona una categoría o crea una nueva.
                </Alert>
              )}

              <TextField
                label="Nombre de la categoría"
                fullWidth
                required
                disabled={formularioDeshabilitado}
                value={formulario.nombre}
                onChange={(event) =>
                  cambiarCampo("nombre", event.target.value)
                }
                error={Boolean(errorNombre)}
                helperText={
                  errorNombre ||
                  `${formulario.nombre.length}/60 caracteres`
                }
                slotProps={{
                  htmlInput: { maxLength: 60 },
                }}
              />

              <TextField
  select
  label="Categoría superior"
  fullWidth
  disabled={formularioDeshabilitado}
  value={formulario.padreId}
  onChange={(event) =>
    cambiarCampo("padreId", event.target.value)
  }
  slotProps={{
    select: {
      displayEmpty: true,
    },
    inputLabel: {
      shrink: true,
    },
  }}
>
                <MenuItem value="">
                  Sin categoría superior
                </MenuItem>

                {padresDisponibles.map((categoria) => (
                  <MenuItem
                    key={categoria.id}
                    value={categoria.id}
                  >
                    {categoria.nombre}
                  </MenuItem>
                ))}
              </TextField>

              <Alert severity="info">
                {formulario.padreId === ""
                  ? "Esta será una categoría principal."
                  : "Esta será una subcategoría."}
              </Alert>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
              >
                <Button
                  variant="contained"
                  onClick={guardar}
                  disabled={
                    formularioDeshabilitado ||
                    Boolean(errorNombre)
                  }
                  sx={{
                    backgroundColor: "#62A7F5",
                    textTransform: "none",
                    fontWeight: "bold",
                  }}
                >
                  {guardando
                    ? "Guardando..."
                    : modoNuevo
                      ? "Crear categoría"
                      : "Guardar cambios"}
                </Button>

                <Button
                  variant="outlined"
                  onClick={cancelar}
                  disabled={guardando || cargando}
                  sx={{ textTransform: "none" }}
                >
                  Cancelar
                </Button>

                {!modoNuevo && categoriaSeleccionada && (
                  <Button
                    color="error"
                    startIcon={<DeleteIcon />}
                    onClick={() => setConfirmarEliminar(true)}
                    disabled={formularioDeshabilitado}
                    sx={{ textTransform: "none" }}
                  >
                    Eliminar
                  </Button>
                )}
              </Stack>
            </Stack>
          </Paper>
        </Box>
      </Box>

      {/* CONFIRMACIÓN DE ELIMINACIÓN */}
      <Dialog
        open={confirmarEliminar}
        onClose={() => {
          if (!guardando) setConfirmarEliminar(false);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Eliminar categoría</DialogTitle>

        <DialogContent>
          <DialogContentText>
            ¿Estás seguro de que deseas eliminar la categoría
            "{categoriaSeleccionada?.nombre}"?
            Esta acción no se puede deshacer.
          </DialogContentText>

          <Alert severity="warning" sx={{ mt: 2 }}>
            No podrás eliminar una categoría que tenga
            subcategorías, productos o servicios asociados.
          </Alert>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setConfirmarEliminar(false)}
            disabled={guardando}
          >
            Cancelar
          </Button>

          <Button
            color="error"
            variant="contained"
            onClick={eliminar}
            disabled={guardando}
          >
            {guardando ? "Eliminando..." : "Eliminar"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* NOTIFICACIONES */}
      <Snackbar
        open={aviso.open}
        autoHideDuration={4000}
        onClose={() =>
          setAviso((anterior) => ({
            ...anterior,
            open: false,
          }))
        }
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "center",
        }}
      >
        <Alert
          severity={aviso.severidad}
          onClose={() =>
            setAviso((anterior) => ({
              ...anterior,
              open: false,
            }))
          }
        >
          {aviso.mensaje}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default CategoriasPage;
