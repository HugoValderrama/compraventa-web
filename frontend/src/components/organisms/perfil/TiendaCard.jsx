
import {
  Box,
  Button,
  Paper,
  Stack,
  Typography,
} from '@mui/material';

import DatoPerfil from '../../molecules/DatoPerfil';

export default function TiendaCard({ empresa, onEditar }) {
  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" sx={{ mb: 1 }}>
        Mi tienda
      </Typography>

      {empresa ? (
        <Stack spacing={1}>
          <DatoPerfil
            etiqueta="Razón social"
            valor={empresa.razonSocial}
          />

          <DatoPerfil
            etiqueta="RUT"
            valor={empresa.rut}
          />

          <DatoPerfil
            etiqueta="Giro"
            valor={empresa.giro}
          />

          <DatoPerfil
            etiqueta="Página web"
            valor={empresa.paginaWeb || 'Sin completar'}
          />

          <DatoPerfil
            etiqueta="Tienda física"
            valor={empresa.direccionLocal || 'Sin completar'}
          />
        </Stack>
      ) : (
        <Typography color="text.secondary">
          Todavía no tienes una empresa registrada.
          Registra tu empresa para completar los datos
          de tu tienda.
        </Typography>
      )}

      <Box sx={{ mt: 3 }}>
        <Button variant="contained" onClick={onEditar}>
          {empresa ? 'Editar tienda' : 'Registrar empresa'}
        </Button>
      </Box>
    </Paper>
  );
}
