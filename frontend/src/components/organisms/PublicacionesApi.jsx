import { Link as RouterLink } from 'react-router-dom'
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material'
import { pesos } from '../../pages/Catalogo/catalogo'
import { rutaPublicacion } from '../../services/comunidadApi'

export default function PublicacionesApi({ items, tipo }) {
  if (!items?.length) return <Paper sx={{ p: 3 }}>Todavía no hay {tipo === 'servicio' ? 'servicios' : 'productos'} publicados.</Paper>
  return <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
    {items.map(p => <Paper key={`${tipo}-${p.id}`} component="article" sx={{ p: 3, minWidth: 0, overflowWrap: 'anywhere' }}>
      <Stack spacing={2} sx={{ height: '100%' }}>
        <Typography component="h3" variant="h6" sx={{ fontWeight: 700 }}>{p.nombre}</Typography>
        <Button component={RouterLink} to={`/tiendas/${encodeURIComponent(p.emprendedorId)}`} sx={{ justifyContent: 'flex-start', p: 0, textTransform: 'none' }}>Por {p.tiendaNombre}</Button>
        <Typography sx={{ fontSize: 24, fontWeight: 800 }}>{pesos(p.precio)}</Typography>
        {p.enOferta && <Chip label="En oferta" color="error" size="small" sx={{ alignSelf: 'flex-start' }} />}
        {p.calificacion != null && <Typography>{p.calificacion} / 5 · {p.totalResenas} reseñas</Typography>}
        <Typography sx={{ flex: 1 }}>{p.descripcion}</Typography>
        <Button variant="contained" component={RouterLink} to={rutaPublicacion(tipo, p.id)}>Ver detalle</Button>
      </Stack>
    </Paper>)}
  </Box>
}
