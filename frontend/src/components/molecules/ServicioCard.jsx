import { Box, Button, Chip, IconButton, Link, Paper, Stack, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import BrushOutlinedIcon from '@mui/icons-material/BrushOutlined'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import HandymanOutlinedIcon from '@mui/icons-material/HandymanOutlined'
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined'
import { AZUL } from '../../constants/colores'
import { precioServicio } from '../../utils/formatos'

const ICONOS = {
  'Talleres y clases': BrushOutlinedIcon,
  'Esmaltado y cocción': BrushOutlinedIcon,
  'Cerámica a medida': PaletteOutlinedIcon,
}

// Primera línea: modalidad · ubicación · duración (lo que exista).
const detalleTexto = (s) =>
  [s.modalidad, s.ubicacion, s.duracion].filter(Boolean).join(' · ')

export default function ServicioCard({
  servicio,
  onVer,
  onEditar,
  onCambiarEstado,
  onEliminar,
}) {
  const Icono = ICONOS[servicio.categoria] ?? HandymanOutlinedIcon
  // true = el servicio está Activo (el botón ofrece "Pausar"); false = Pausado (ofrece "Activar").
  const pausar = servicio.estado === 'Activo'

  return (
    <Paper sx={{ p: 2, mb: 2 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ alignItems: { sm: 'center' } }}
      >
        <Box
          aria-hidden="true"
          sx={{
            width: 64,
            height: 64,
            flexShrink: 0,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 2,
            bgcolor: alpha(AZUL, 0.15),
            color: AZUL,
          }}
        >
          <Icono fontSize="large" />
        </Box>

        <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
          <Link
            component="button"
            type="button"
            underline="hover"
            color="inherit"
            aria-label={`Ver detalle de ${servicio.nombre}`}
            onClick={() => onVer(servicio)}
            sx={{ fontWeight: 600, fontSize: 18, textAlign: 'left' }}
          >
            {servicio.nombre}
          </Link>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {detalleTexto(servicio)}
          </Typography>
          {servicio.diasHorario && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {servicio.diasHorario}
            </Typography>
          )}
        </Stack>

        <Stack spacing={1} sx={{ alignItems: { xs: 'flex-start', sm: 'flex-end' } }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            {/* El chip usa el mismo dato que el botón, así nunca se contradicen. */}
            <Chip
              label={pausar ? 'Activo' : 'Pausado'}
              size="small"
              color={pausar ? 'success' : 'default'}
              sx={{ fontWeight: 600 }}
            />
            <Typography sx={{ color: AZUL, fontWeight: 800 }}>
              {precioServicio(servicio)}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Button variant="outlined" onClick={() => onEditar(servicio)}>
              Editar
            </Button>
            <Button variant="contained" onClick={() => onCambiarEstado(servicio)}>
              {pausar ? 'Pausar' : 'Activar'}
            </Button>
            <IconButton
              color="error"
              aria-label={`Eliminar ${servicio.nombre}`}
              onClick={() => onEliminar(servicio)}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </Stack>
        </Stack>
      </Stack>
    </Paper>
  )
}