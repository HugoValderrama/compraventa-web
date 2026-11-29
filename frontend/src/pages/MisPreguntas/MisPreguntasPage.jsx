import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom'
import { Alert, Box, Button, CircularProgress, Container, Divider, MenuItem, Pagination, Paper, Stack, TextField, Typography } from '@mui/material'
import TopNavBar from '../../components/organisms/TopNavBar'
import { PreguntaApi } from '../../components/organisms/ComunidadPublicacion'
import { rutaPublicacion, useConsultaComunidad } from '../../services/comunidadApi'

function PantallaPreguntas({ recibidas = false }) {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const estado = ['todas', 'pendientes', 'respondidas'].includes(params.get('estado')) ? params.get('estado') : 'todas'
  const n = Number(params.get('pagina') || 1)
  const pagina = Number.isSafeInteger(n) && n > 0 ? n : 1
  const consulta = useConsultaComunidad(`${recibidas ? '/emprendedor/preguntas?' : '/preguntas?ambito=mias&'}estado=${estado}&pagina=${pagina}${id ? '&preguntaId=' + encodeURIComponent(id) : ''}`)
  const base = recibidas ? '/preguntas-recibidas' : '/mis-preguntas'
  const d = consulta.datos
  const valido = d && Array.isArray(d.items) && Number.isSafeInteger(d.total)
  return <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
    <TopNavBar title={recibidas ? 'Preguntas recibidas' : 'Mis preguntas'} />
    <Container component="main" maxWidth="lg" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Paper sx={{ p: 3 }}>
          <Typography component="h1" variant="h4" sx={{ mb: 2 }}>{recibidas ? 'Preguntas recibidas' : 'Mis preguntas'}</Typography>
          <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', gap: 1 }}>
            <TextField select label="Estado" value={estado} onChange={e => setParams({ estado: e.target.value, pagina: '1' })} sx={{ minWidth: 180 }}>
              <MenuItem value="todas">Todas</MenuItem><MenuItem value="pendientes">Pendientes</MenuItem><MenuItem value="respondidas">Respondidas</MenuItem>
            </TextField>
            <Button component={RouterLink} to={recibidas ? '/emprendedor' : '/catalogo'}>Volver</Button>
            {id && <Button component={RouterLink} to={base}>Ver todas las preguntas</Button>}
          </Stack>
        </Paper>
        {consulta.cargando ? <CircularProgress aria-label="Cargando preguntas" sx={{ color: 'white' }} /> : consulta.error ? <Alert severity="error" action={<Button onClick={consulta.recargar}>Reintentar</Button>}>{consulta.error}</Alert>
          : !valido ? <Alert severity="error">La respuesta de preguntas no tiene el formato esperado.</Alert> : <>
            {d.items.map(p => <Paper key={p.id} sx={{ p: 3 }}>
              <Stack spacing={2}>
                <Button component={RouterLink} to={rutaPublicacion(p.tipo, p.publicacionId)} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>{p.publicacionNombre} · Ver publicación</Button>
                <Divider /><PreguntaApi pregunta={p} puedeResponder={recibidas} onCambio={consulta.recargar} />
              </Stack>
            </Paper>)}
            {d.total === 0 && <Paper sx={{ p: 3 }}>No hay preguntas en esta sección.</Paper>}
            {d.totalPaginas > 1 && <Paper sx={{ p: 1 }}><Pagination count={d.totalPaginas} page={pagina} onChange={(_, p) => setParams({ estado, pagina: String(p) })} /></Paper>}
          </>}
      </Stack>
    </Container>
  </Box>
}

export default function MisPreguntasPage() { return <PantallaPreguntas /> }
export function PreguntasRecibidasPage() { return <PantallaPreguntas recibidas /> }
