
import { useEffect, useState } from 'react';

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';

import {
  registrarEmpresa,
  updateEmpresa,
} from '../../../services/api';

import {
  MAX_DIRECCION_LOCAL,
  MAX_GIRO,
  MAX_PAGINA_WEB,
  MAX_RAZON_SOCIAL,
  validarDireccionLocal,
  validarGiro,
  validarPaginaWeb,
  validarRazonSocial,
  validarRut,
  formatearRut,
} from '../../../utils/validacionesTienda';

const CAMPOS = [
  {
    campo: 'razonSocial',
    etiqueta: 'Razón social',
    max: MAX_RAZON_SOCIAL,
    requerido: true,
  },
  {
    campo: 'rut',
    etiqueta: 'RUT de la empresa',
    ayuda: 'Ejemplo: 76543210-3',
    requerido: true,
  },
  {
    campo: 'giro',
    etiqueta: 'Giro',
    max: MAX_GIRO,
    requerido: true,
  },
  {
    campo: 'paginaWeb',
    etiqueta: 'Página web (opcional)',
    max: MAX_PAGINA_WEB,
    placeholder: 'mitienda.cl',
  },
  {
    campo: 'direccionLocal',
    etiqueta: 'Dirección del local (opcional)',
    max: MAX_DIRECCION_LOCAL,
    ayuda: 'Debe coincidir con una dirección registrada.',
  },
];

const VALIDADORES = {
  razonSocial: validarRazonSocial,
  rut: validarRut,
  giro: validarGiro,
  paginaWeb: validarPaginaWeb,
  direccionLocal: validarDireccionLocal,
};

const desdeEmpresa = (e) => ({
  razonSocial: e?.razonSocial ?? '',
  rut: e?.rut ?? '',
  giro: e?.giro ?? '',
  paginaWeb: e?.paginaWeb ?? '',
  direccionLocal: e?.direccionLocal ?? '',
});

export default function TiendaDialog({
  open,
  onClose,
  empresa,
  onActualizado,
  onError,
}) {
  const esRegistro = !empresa;

  const [form, setForm] = useState(
    () => desdeEmpresa(empresa)
  );

  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');

  useEffect(() => {
    if (open) {
      setForm(desdeEmpresa(empresa));
      setErrores({});
      setErrorGeneral('');
    }
  }, [open, empresa]);

  // Validar mientras el usuario escribe
  const cambiar = (campo) => (e) => {
    if (guardando) return;

    let valor = e.target.value;

    if (campo === 'rut') {
      valor = formatearRut(valor);
    }

    setForm((f) => ({
      ...f,
      [campo]: valor,
    }));

    setErrores((er) => ({
      ...er,
      [campo]: VALIDADORES[campo](valor),
    }));

    setErrorGeneral('');
  };

  const cerrar = () => {
    if (!guardando) onClose();
  };

  const enviar = async (e) => {
    e.preventDefault();

    if (guardando) return;

    setErrorGeneral('');

    const direccionSinCambios =
      !esRegistro &&
      form.direccionLocal.trim() ===
        (empresa?.direccionLocal ?? '').trim();

    const nuevos = {};

    CAMPOS.forEach(({ campo }) => {
      if (campo === 'rut' && !esRegistro) {
        nuevos[campo] = '';
      } else if (
        campo === 'direccionLocal' &&
        direccionSinCambios
      ) {
        nuevos[campo] = '';
      } else {
        nuevos[campo] = VALIDADORES[campo](form[campo]);
      }
    });

    setErrores(nuevos);

    if (Object.values(nuevos).some(Boolean)) {
      return;
    }

    const datos = {
      razonSocial: form.razonSocial.trim(),

      rut: form.rut
        .replace(/\./g, '')
        .trim()
        .toUpperCase(),

      giro: form.giro.trim(),

      paginaWeb: form.paginaWeb.trim() || null,

      direccionLocal:
        form.direccionLocal.trim() || null,

      direccionLocalId: direccionSinCambios
        ? empresa?.direccionLocalId ?? null
        : null,
    };

    setGuardando(true);

    try {
      const actualizada = esRegistro
        ? await registrarEmpresa(datos)
        : await updateEmpresa(datos);

      onActualizado(
        actualizada,
        esRegistro
          ? 'Empresa registrada correctamente.'
          : 'Datos de la tienda actualizados correctamente.'
      );

      onClose();

    } catch (err) {
      setErrorGeneral(
        err.message ||
          'No se pudieron guardar los datos de la empresa.'
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={cerrar}
      fullWidth
      maxWidth="sm"
    >
      <form onSubmit={enviar} noValidate>

        <DialogTitle>
          {esRegistro
            ? 'Registrar empresa'
            : 'Editar tienda'}
        </DialogTitle>

        <DialogContent>

          {errorGeneral && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {errorGeneral}
            </Alert>
          )}

          <Stack spacing={2} sx={{ pt: 1 }}>

            {CAMPOS.map(({
              campo,
              etiqueta,
              max,
              ayuda,
              placeholder,
              requerido,
            }) => (
              <TextField
                key={campo}
                label={etiqueta}
                value={form[campo]}
                onChange={cambiar(campo)}
                placeholder={placeholder}
                error={Boolean(errores[campo])}
                helperText={
                  errores[campo] ||
                  (
                    campo === 'rut' && !esRegistro
                      ? 'El RUT no se puede modificar.'
                      : ayuda ||
                        (
                          max
                            ? `${form[campo].length}/${max}`
                            : ''
                        )
                  )
                }
                required={requerido}
                disabled={
                  guardando ||
                  (campo === 'rut' && !esRegistro)
                }
                fullWidth
              />
            ))}

          </Stack>

        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>

          <Button
            onClick={cerrar}
            disabled={guardando}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="contained"
            disabled={guardando}
          >
            {guardando
              ? 'Guardando…'
              : esRegistro
                ? 'Registrar empresa'
                : 'Guardar cambios'}
          </Button>

        </DialogActions>

      </form>
    </Dialog>
  );
}
