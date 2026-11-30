
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@mui/material';

import ListaAgregable from '../../molecules/ListaAgregable';
import { actualizarCorreos } from '../../../services/api';
import { validarCorreo } from '../../../utils/validaciones';

const normalizarCorreo = (valor) =>
  (valor ?? '').trim().toLowerCase();

export default function CorreosDialog({
  open,
  onClose,
  correos,
  onActualizado,
  onError,
}) {
  const [ocupado, setOcupado] = useState(false);

  const guardar = async (nuevos, mensaje) => {
    if (ocupado) return false;

    const normalizados = nuevos.map(normalizarCorreo);

    if (normalizados.length === 0) {
      onError('Debes mantener al menos un correo registrado.');
      return false;
    }

    for (const correo of normalizados) {
      const error = validarCorreo(correo);

      if (error) {
        onError(error);
        return false;
      }

      if (correo.length > 50) {
        onError('El correo no puede superar los 50 caracteres.');
        return false;
      }
    }

    if (new Set(normalizados).size !== normalizados.length) {
      onError('No puedes registrar correos duplicados.');
      return false;
    }

    setOcupado(true);

    try {
      const actualizado = await actualizarCorreos(normalizados);

      onActualizado(actualizado, mensaje);

      return true;
    } catch (err) {
      onError(
        err.message ||
          'No se pudieron actualizar los correos. Inténtalo de nuevo.'
      );

      return false;
    } finally {
      setOcupado(false);
    }
  };

  const validar = (correo, items) => {
    const normalizado = normalizarCorreo(correo);

    const mensaje = validarCorreo(normalizado);

    if (mensaje) return mensaje;

    if (normalizado.length > 50) {
      return 'El correo no puede superar los 50 caracteres.';
    }

    if (
      items.some(
        (c) => normalizarCorreo(c) === normalizado
      )
    ) {
      return 'Este correo ya está registrado.';
    }

    return '';
  };

  return (
    <Dialog
      open={open}
      onClose={ocupado ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>Mis correos</DialogTitle>

      <DialogContent>
        <ListaAgregable
          items={correos}
          etiquetaCampo="Nuevo correo"
          placeholder="correo@ejemplo.cl"
          tipoInput="email"
          validar={validar}
          normalizar={normalizarCorreo}
          ocupado={ocupado}
          onAgregar={(c) =>
            guardar(
              [...correos, c],
              'Correo agregado correctamente.'
            )
          }
          onQuitar={(c) =>
            guardar(
              correos.filter((x) => x !== c),
              'Correo eliminado correctamente.'
            )
          }
        />
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={ocupado}>
          Cerrar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
