import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom'
import { Alert, Box, Button, CircularProgress, Container, Pagination, Paper, Stack, Typography } from '@mui/material'
import TopNavBar from '../../components/organisms/TopNavBar'
import PublicacionesApi from '../../components/organisms/PublicacionesApi'
import { useConsultaComunidad } from '../../services/comunidadApi'

const pagina = s => /^\d+$/.test(s || '') && Number.isSafeInteger(Number(s)) && Number(s) > 0 ? Number(s) : 1
function webSegura(valor) {
  try { const u = new URL(valor); return ['http:', 'https:'].includes(u.protocol) ? u.href : null } catch { return null }
}

export default function TiendaPublicaPage() {
  const { emprendedorId } = useParams()
  const [params, setParams] = useSearchParams()
  const pp = pagina(params.get('paginaProductos'))
  const ps = pagina(params.get('paginaServicios'))
  const consulta = useConsultaComunidad(`/tiendas/${encodeURIComponent(emprendedorId)}?paginaProductos=${pp}&paginaServicios=${ps}&tamanoPagina=12`)
  const d = consulta.datos
  const web = webSegura(d?.tienda?.sitioWeb)
  const cambiar = (clave, n) => setParams(anterior => { const p = new URLSearchParams(anterior); p.set(clave, String(n)); return p })
  const valido = d?.tienda && Array.isArray(d.productos?.items) && Array.isArray(d.servicios?.items)
  return <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
    <TopNavBar title="Tienda pública" />
    <Container component="main" maxWidth="lg" sx={{ py: 3 }}>
      <Stack direction="row" spacing={2} sx={{ mb: 3 }}><Button variant="contained" component={RouterLink} to="/">Volver al inicio</Button><Button variant="contained" component={RouterLink} to="/catalogo">Ver catálogo</Button></Stack>
      {consulta.cargando ? <CircularProgress aria-label="Cargando tienda" sx={{ color: 'white' }} /> : consulta.error ? <Alert severity="error" action={<Button onClick={consulta.recargar}>Reintentar</Button>}>{consulta.error}</Alert>
        : !valido ? <Alert severity="error">La tienda no tiene el formato esperado.</Alert> : <Stack spacing={3}>
          <Paper sx={{ p: 3 }}><Typography component="h1" variant="h4">{d.tienda.nombre}</Typography>{d.tienda.giro && <Typography>{d.tienda.giro}</Typography>}{web && <Button component="a" href={web} target="_blank" rel="noopener noreferrer">Sitio web de la tienda</Button>}</Paper>
          <Typography component="h2" variant="h5" color="white">Productos · {d.productos.total}</Typography>
          <PublicacionesApi items={d.productos.items} tipo="producto" />
          {d.productos.totalPaginas > 1 && <Paper sx={{ p: 1 }}><Pagination aria-label="Páginas de productos de la tienda" count={d.productos.totalPaginas} page={pp} onChange={(_, n) => cambiar('paginaProductos', n)} /></Paper>}
          <Typography component="h2" variant="h5" color="white">Servicios · {d.servicios.total}</Typography>
          <PublicacionesApi items={d.servicios.items} tipo="servicio" />
          {d.servicios.totalPaginas > 1 && <Paper sx={{ p: 1 }}><Pagination aria-label="Páginas de servicios de la tienda" count={d.servicios.totalPaginas} page={ps} onChange={(_, n) => cambiar('paginaServicios', n)} /></Paper>}
        </Stack>}
    </Container>
  </Box>
}
