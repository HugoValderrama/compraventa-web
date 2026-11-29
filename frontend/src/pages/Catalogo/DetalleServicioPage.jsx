import * as React from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import { Alert, Box, Button, Chip, CircularProgress, Container, Divider, Paper, Rating, Stack, Typography } from '@mui/material'
import ComunidadPublicacion from '../../components/organisms/ComunidadPublicacion'
import TopNavBar from '../../components/organisms/TopNavBar'
import { pesos } from './catalogo.js'
import { caracteristicasProducto as filasCaracteristicas, fechaProducto as fechaRegistro, regresoAlCatalogo } from './detalleProducto.js'
import { consultarDetalleServicio, leerIdServicio, regresoAServicios } from './detalleServicioPublico.js'

function CaracteristicasServicio({ datos }) {
  const filas = filasCaracteristicas(datos)
  return (
    <Paper component="section" aria-labelledby="caracteristicas-servicio" elevation={0} sx={{ p: 3 }}>
      <Typography id="caracteristicas-servicio" component="h2" variant="h6" sx={{ mb: 2, fontWeight: 700 }}>Características del servicio</Typography>
      {filas.length ? <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(120px, 1fr) 2fr' }, columnGap: 3 }}>
        {filas.map((fila, index) => <React.Fragment key={fila.nombre + index}>
          <Typography component="dt" sx={{ fontWeight: 600, py: 1, overflowWrap: 'anywhere' }}>{fila.nombre}</Typography>
          <Typography component="dd" sx={{ m: 0, py: 1, borderBottom: '1px solid', borderColor: 'divider', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{fila.valor}</Typography>
        </React.Fragment>)}
      </Box> : <Typography color="text.secondary">Sin características adicionales.</Typography>}
    </Paper>
  )
}

export default function DetalleServicioPage() {
  const { id: parametroId } = useParams()
  const location = useLocation()
  const id = leerIdServicio(parametroId)
  const volverServicios = regresoAServicios(location.state?.desdeServicios)
  const volverProductos = regresoAlCatalogo(location.state?.desdeProductos)
  const [intento, setIntento] = React.useState(0)
  const [datos, setDatos] = React.useState({ clave: '', detalle: null, estado: 0, error: '' })
  const clave = (id || parametroId || '') + '|' + intento
  const cargando = Boolean(id) && datos.clave !== clave
  const error = !id ? 'El identificador del servicio no es válido.' : datos.clave === clave ? datos.error : ''
  const estado = !id ? 400 : datos.estado
  const detalle = !cargando && !error && datos.clave === clave ? datos.detalle : null
  const servicio = detalle?.servicio

  React.useEffect(() => { window.scrollTo(0, 0) }, [id])
  React.useEffect(() => {
    if (!id) return undefined
    const controlador = new AbortController()
    let vigente = true
    consultarDetalleServicio(id, { signal: controlador.signal }).then((respuesta) => {
      if (!vigente || controlador.signal.aborted) return
      setDatos({ clave, detalle: respuesta, estado: 200, error: '' })
    }).catch((error) => {
      if (!vigente || controlador.signal.aborted) return
      setDatos({ clave, detalle: null, estado: error.estado || 0, error: error.message || 'No pudimos cargar el servicio.' })
    })
    return () => { vigente = false; controlador.abort() }
  }, [id, clave])

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar title="Detalle del servicio" />
      <Container component="main" maxWidth="lg" sx={{ py: 3 }}>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', justifyContent: 'space-between', mb: 3 }}>
          <Button component={RouterLink} to={volverServicios} state={{ desde: volverProductos }} variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>Volver al catálogo de servicios</Button>
          <Button component={RouterLink} to={volverProductos} variant="contained" sx={{ bgcolor: '#62A7F5', color: '#111', textTransform: 'none' }}>Ver productos</Button>
        </Stack>
        <Box aria-live="polite" aria-busy={cargando}>
          {cargando ? (
            <Paper role="status" elevation={0} sx={{ p: 5, display: 'flex', gap: 2, alignItems: 'center', justifyContent: 'center' }}><CircularProgress size={28} aria-label="Cargando detalle del servicio" /> Cargando servicio…</Paper>
          ) : error ? (
            <Paper elevation={0} sx={{ p: 3 }}>
              <Typography component="h1" variant="h5" sx={{ mb: 2, fontWeight: 700 }}>{estado === 404 ? 'Servicio no disponible' : estado === 400 ? 'Servicio inválido' : 'No pudimos mostrar el servicio'}</Typography>
              <Alert severity={estado === 400 || estado === 404 ? 'info' : 'error'}>{error}</Alert>
              {id && <Button onClick={() => setIntento((n) => n + 1)} sx={{ mt: 2, textTransform: 'none' }}>Reintentar</Button>}
            </Paper>
          ) : servicio && (
            <Stack spacing={3}>
              <Paper component="article" aria-labelledby="nombre-servicio" elevation={0} sx={{ p: { xs: 2, sm: 3 }, overflow: 'hidden' }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: 3 }}>
                  <Box sx={{ bgcolor: '#EEF5FD', aspectRatio: '4 / 3', display: 'grid', placeItems: 'center', borderRadius: 1 }}><Typography sx={{ color: '#52677E' }}>Sin imagen</Typography></Box>
                  <Stack spacing={2} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography variant="caption" sx={{ color: '#1F66AE', fontWeight: 700 }}>{servicio.categorias.map((c) => c.nombre).join(' · ') || 'Sin categoría'}</Typography>
                    <Typography id="nombre-servicio" component="h1" variant="h4" sx={{ fontWeight: 700 }}>{servicio.nombre}</Typography>
                    {servicio.tiendaNombre && <Button component={RouterLink} to={`/tiendas/${encodeURIComponent(servicio.emprendedorId)}`} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>Ver tienda: {servicio.tiendaNombre}</Button>}
                    {servicio.calificacion === null ? <Typography color="text.secondary">Sin calificaciones</Typography> : <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                      <Rating readOnly value={servicio.calificacion} precision={0.5} getLabelText={(valor) => valor + ' de 5 estrellas'} />
                      <Typography>{servicio.calificacion.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} / 5 · {servicio.totalResenas} {servicio.totalResenas === 1 ? 'reseña' : 'reseñas'}</Typography>
                    </Stack>}
                    <Typography aria-label="Precio del servicio" sx={{ fontSize: 32, fontWeight: 800, color: '#1F66AE' }}>{pesos(servicio.precio)}</Typography>
                    {servicio.enOferta && <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center', rowGap: 1 }}><Typography sx={{ textDecoration: 'line-through', color: 'text.secondary' }}>{pesos(servicio.precioBase)}</Typography><Chip label="En oferta" size="small" color="error" /></Stack>}
                    <Typography sx={{ whiteSpace: 'pre-wrap' }}>{servicio.descripcion || 'Sin descripción adicional.'}</Typography>
                    {servicio.edadMinima > 0 && <Typography>Edad mínima: {servicio.edadMinima} años</Typography>}
                    <Divider />
                    <Typography variant="body2" color="text.secondary">Publicado el {fechaRegistro(servicio.fechaPublicacion)}</Typography>
                    {detalle.fechaFin && <Typography variant="body2" color="text.secondary">Disponible hasta el {fechaRegistro(detalle.fechaFin)}</Typography>}
                  </Stack>
                </Box>
              </Paper>
              <Paper component="section" aria-labelledby="comunas-servicio" elevation={0} sx={{ p: 3 }}>
                <Typography id="comunas-servicio" component="h2" variant="h6" sx={{ mb: 2, fontWeight: 700 }}>Comunas de atención</Typography>
                {servicio.comunas.length ? <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>{servicio.comunas.map((c) => <Chip key={c.id} label={c.nombre} sx={{ maxWidth: '100%' }} />)}</Stack> : <Typography color="text.secondary">Sin comunas de atención registradas.</Typography>}
              </Paper>
              <ComunidadPublicacion key={id} tipo="servicio" publicacionId={Number(id)} emprendedorId={servicio.emprendedorId} onResena={() => setIntento(n => n + 1)} />
              <CaracteristicasServicio datos={detalle.caracteristicas} />
            </Stack>
          )}
        </Box>
      </Container>
    </Box>
  )
}
