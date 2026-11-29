import { Link as RouterLink } from 'react-router-dom'
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material'
import PublicacionesApi from '../../components/organisms/PublicacionesApi'
import { useConsultaComunidad } from '../../services/comunidadApi'

export default function InicioApi() {
  const consulta = useConsultaComunidad('/home')
  if (consulta.cargando) return <CircularProgress aria-label="Cargando inicio" sx={{ color: 'white' }} />
  if (consulta.error) return <Alert severity="error" action={<Button onClick={consulta.recargar}>Reintentar</Button>}>{consulta.error}</Alert>
  const d = consulta.datos
  if (!Array.isArray(d?.productos) || !Array.isArray(d?.servicios) || !Array.isArray(d?.tiendas)) return <Alert severity="error">El inicio no tiene el formato esperado.</Alert>
  return <Stack spacing={3} component="section" aria-label="Publicaciones recientes" sx={{ mb: 3 }}>
    <Typography component="h2" variant="h5" color="white">Productos recientes · {d.totalProductos} publicados</Typography>
    <PublicacionesApi items={d.productos} tipo="producto" />
    <Button component={RouterLink} to="/catalogo" variant="contained" sx={{ alignSelf: 'flex-start' }}>Ver todos los productos</Button>
    <Typography component="h2" variant="h5" color="white">Servicios recientes · {d.totalServicios} publicados</Typography>
    <PublicacionesApi items={d.servicios} tipo="servicio" />
    <Button component={RouterLink} to="/catalogo/servicios" variant="contained" sx={{ alignSelf: 'flex-start' }}>Ver todos los servicios</Button>
    <Typography component="h2" variant="h5" color="white">Tiendas con publicaciones disponibles</Typography>
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      {d.tiendas.map(t => <Button key={t.id} component={RouterLink} to={`/tiendas/${encodeURIComponent(t.id)}`} variant="contained" sx={{ bgcolor: 'white', color: '#3026A6' }}>{t.nombre}</Button>)}
      {!d.tiendas.length && <Typography color="white">Todavía no hay tiendas con publicaciones disponibles.</Typography>}
    </Stack>
  </Stack>
}
