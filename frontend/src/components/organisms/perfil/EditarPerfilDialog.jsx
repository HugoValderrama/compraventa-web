
import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';

import { obtenerPerfil, updateMe } from '../../../services/api';

import {
  fechaMaximaMayorEdad,
  validarFechaNacimiento,
  validarNombrePerfil,
} from '../../../utils/validaciones';

const formularioInicial = {
  nombre1: '',
  nombre2: '',
  apellido1: '',
  apellido2: '',
  fechaNacimiento: '',
};

export default function EditarPerfilDialog({
  open,
  onClose,
  usuario,
  onActualizado,
  onError,
}) {
  const [form, setForm] = useState(formularioInicial);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');

  useEffect(() => {
    if (!open) return;

    let activo = true;

    const cargarPerfil = async () => {
      setCargando(true);
      setErrores({});
      setErrorCarga('');

      try {
        const datos = await obtenerPerfil();

        if (!activo) return;

        setForm({
          nombre1: datos.nombre1 ?? '',
          nombre2: datos.nombre2 ?? '',
          apellido1: datos.apellido1 ?? '',
          apellido2: datos.apellido2 ?? '',
          fechaNacimiento: datos.fechaNacimiento ?? '',
        });
      } catch (err) {
        if (activo) {
          setErrorCarga(
            err.message || 'No se pudo cargar el perfil.'
          );
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarPerfil();

    return () => {
      activo = false;
    };
  }, [open]);

  const cambiar = (campo) => (e) => {
    setForm((f) => ({
      ...f,
      [campo]: e.target.value,
    }));

    setErrores((er) => ({
      ...er,
      [campo]: '',
    }));
  };

  const cerrar = () => {
    if (!guardando) onClose();
  };

  const enviar = async (e) => {
    e.preventDefault();

    if (guardando || cargando || errorCarga) return;

    const nuevos = {
      nombre1: validarNombrePerfil(
        form.nombre1,
        'El primer nombre'
      ),

      nombre2: validarNombrePerfil(
        form.nombre2,
        'El segundo nombre',
        false
      ),

      apellido1: validarNombrePerfil(
        form.apellido1,
        'El primer apellido'
      ),

      apellido2: validarNombrePerfil(
        form.apellido2,
        'El segundo apellido',
        false
      ),

      fechaNacimiento:
        validarFechaNacimiento(form.fechaNacimiento) ||
        (form.fechaNacimiento < '1940-01-01'
          ? 'La fecha no puede ser anterior a 1940.'
          : ''),
    };

    if (Object.values(nuevos).some(Boolean)) {
      setErrores(nuevos);
      return;
    }

    setGuardando(true);

    try {
      const actualizado = await updateMe({
        nombre1: form.nombre1.trim(),
        nombre2: form.nombre2.trim() || null,
        apellido1: form.apellido1.trim(),
        apellido2: form.apellido2.trim() || null,
        fechaNacimiento: form.fechaNacimiento,
      });

      onActualizado(
        actualizado,
        'Perfil actualizado correctamente.'
      );

      onClose();
    } catch (err) {
      onError(
        err.message ||
          'No se pudo actualizar el perfil. Inténtalo de nuevo.'
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onClose={cerrar} fullWidth maxWidth="sm">
      <form onSubmit={enviar} noValidate>
        <DialogTitle>Editar perfil</DialogTitle>

        <DialogContent>
          {cargando ? (
            <Stack alignItems="center" sx={{ py: 4 }}>
              <CircularProgress />
            </Stack>
          ) : errorCarga ? (
            <Alert severity="error">{errorCarga}</Alert>
          ) : (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField
                label="RUN"
                value={usuario.run}
                disabled
                helperText="El RUN no se puede modificar."
                fullWidth
              />

              <TextField
                label="Primer nombre"
                value={form.nombre1}
                onChange={cambiar('nombre1')}
                error={Boolean(errores.nombre1)}
                helperText={errores.nombre1}
                slotProps={{ htmlInput: { maxLength: 20 } }}
                disabled={guardando}
                fullWidth
                required
              />

              <TextField
                label="Segundo nombre (opcional)"
                value={form.nombre2}
                onChange={cambiar('nombre2')}
                error={Boolean(errores.nombre2)}
                helperText={errores.nombre2}
                slotProps={{ htmlInput: { maxLength: 20 } }}
                disabled={guardando}
                fullWidth
              />

              <TextField
                label="Primer apellido"
                value={form.apellido1}
                onChange={cambiar('apellido1')}
                error={Boolean(errores.apellido1)}
                helperText={errores.apellido1}
                slotProps={{ htmlInput: { maxLength: 20 } }}
                disabled={guardando}
                fullWidth
                required
              />

              <TextField
                label="Segundo apellido (opcional)"
                value={form.apellido2}
                onChange={cambiar('apellido2')}
                error={Boolean(errores.apellido2)}
                helperText={errores.apellido2}
                slotProps={{ htmlInput: { maxLength: 20 } }}
                disabled={guardando}
                fullWidth
              />

              <TextField
                label="Fecha de nacimiento"
                type="date"
                value={form.fechaNacimiento}
                onChange={cambiar('fechaNacimiento')}
                error={Boolean(errores.fechaNacimiento)}
                helperText={errores.fechaNacimiento}
                slotProps={{
                  inputLabel: { shrink: true },
                  htmlInput: {
                    min: '1940-01-01',
                    max: fechaMaximaMayorEdad(),
                  },
                }}
                disabled={guardando}
                fullWidth
                required
              />
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrar} disabled={guardando}>
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="contained"
            disabled={guardando || cargando || Boolean(errorCarga)}
          >
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
