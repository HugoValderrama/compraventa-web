import { useState } from 'react';

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';

import ListaAgregable from '../../molecules/ListaAgregable';

import { actualizarTelefonos } from '../../../services/api';

import {
  normalizarTelefono,
  validarTelefono,
  formatearTelefono,
} from '../../../utils/validaciones';

export default function TelefonosDialog({
  open,
  onClose,
  telefonos,
  onActualizado,
  onError,
}) {
  const [guardando, setGuardando] = useState(false);

  const items = telefonos ?? [];

  // Validar teléfono y evitar duplicados
  const validar = (valor, existentes) => {
    const error = validarTelefono(valor);

    if (error) return error;

    const normalizado = normalizarTelefono(valor);

    const duplicado = existentes.some(
      (telefono) =>
        normalizarTelefono(telefono) === normalizado
    );

    if (duplicado) {
      return 'No puedes ingresar teléfonos duplicados.';
    }

    return '';
  };

  // Guardar teléfonos en el backend
  const guardar = async (valores) => {
    if (guardando) return false;

    const normalizados = valores.map(normalizarTelefono);

    if (normalizados.length === 0) {
      onError('Debes mantener al menos un teléfono.');
      return false;
    }

    for (const telefono of normalizados) {
      const error = validarTelefono(telefono);

      if (error) {
        onError(error);
        return false;
      }
    }

    if (new Set(normalizados).size !== normalizados.length) {
      onError('No puedes ingresar teléfonos duplicados.');
      return false;
    }

    setGuardando(true);

    try {
      const actualizado = await actualizarTelefonos(
        normalizados
      );

      onActualizado(
        actualizado,
        'Teléfonos actualizados correctamente.'
      );

      return true;

    } catch (err) {
      onError(
        err.message ||
          'No se pudieron actualizar los teléfonos.'
      );

      return false;

    } finally {
      setGuardando(false);
    }
  };

  // Agregar teléfono
  const agregar = async (telefono) => {
    return guardar([...items, telefono]);
  };

  // Eliminar teléfono
  const quitar = async (telefono) => {
    if (items.length <= 1) {
      onError('Debes mantener al menos un teléfono.');
      return false;
    }

    return guardar(
      items.filter((item) => item !== telefono)
    );
  };

  // Impedir cerrar mientras se guarda
  const cerrar = () => {
    if (!guardando) {
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={cerrar}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>Mis teléfonos</DialogTitle>

      <DialogContent>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mb: 2 }}
        >
          Administra tus números de teléfono.
          Debes mantener al menos uno registrado.
        </Typography>

        <ListaAgregable
          items={items}
          etiquetaCampo="Teléfono"
          placeholder="+56912345678"
          tipoInput="tel"
          validar={validar}
          normalizar={normalizarTelefono}
          formatear={formatearTelefono}
          onAgregar={agregar}
          onQuitar={quitar}
          ocupado={guardando}
        />
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button
          onClick={cerrar}
          disabled={guardando}
        >
          Cerrar
        </Button>
      </DialogActions>
    </Dialog>
  );
}