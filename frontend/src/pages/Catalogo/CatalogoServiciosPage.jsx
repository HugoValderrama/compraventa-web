import * as React from 'react'
import { Link as RouterLink, useLocation, useSearchParams } from 'react-router-dom'
import { Alert, Box, Button, Chip, CircularProgress, Container, MenuItem, Pagination, Paper, Rating, Stack, TextField, Typography } from '@mui/material'
import TopNavBar from '../../components/organisms/TopNavBar'
import { actualizarFiltro, construirConsulta, leerFiltros, limpiarFiltros, pesos } from './catalogo.js'
import { PanelFiltros } from './CatalogoGeneralPage.jsx'
import { regresoAlCatalogo } from './detalleProducto.js'
import { consultarServiciosPublicos } from './serviciosPublicos.js'

function TarjetaServicio({ servicio, volverA, desdeProductos }) {
  return (
    <Paper component="article" aria-labelledby={'servicio-' + servicio.id} elevation={0} sx={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <Box sx={{ aspectRatio: '4 / 3', bgcolor: '#EEF5FD', display: 'grid', placeItems: 'center' }}><Typography variant="body2" sx={{ color: '#52677E' }}>Sin imagen</Typography></Box>
      <Stack spacing={1} sx={{ p: 2, flex: 1, overflowWrap: 'anywhere' }}>
        <Typography variant="caption" sx={{ color: '#1F66AE', fontWeight: 700 }}>{servicio.categorias.map((c) => c.nombre).join(' · ') || 'Sin categoría'}</Typography>
        <Typography id={'servicio-' + servicio.id} component="h2" sx={{ fontSize: 20, fontWeight: 700 }}>{servicio.nombre}</Typography>
        {servicio.tiendaNombre && <Typography variant="body2" color="text.secondary">Por {servicio.tiendaNombre}</Typography>}
        <Typography aria-label="Precio del servicio" sx={{ color: '#1F66AE', fontWeight: 800, fontSize: 24 }}>{pesos(servicio.precio)}</Typography>
        {servicio.enOferta && <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
          <Typography variant="body2" sx={{ textDecoration: 'line-through', color: 'text.secondary' }}>{pesos(servicio.precioBase)}</Typography>
          <Chip label="En oferta" size="small" color="error" />
        </Stack>}
        {servicio.calificacion === null ? <Typography variant="body2" color="text.secondary">Sin calificaciones</Typography> : (
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Rating readOnly size="small" value={servicio.calificacion} precision={0.5} getLabelText={(valor) => valor + ' de 5 estrellas'} />
            <Typography variant="body2">{servicio.calificacion.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} / 5 · {servicio.totalResenas} {servicio.totalResenas === 1 ? 'reseña' : 'reseñas'}</Typography>
          </Stack>
        )}
        {servicio.descripcion && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{servicio.descripcion}</Typography>}
        {servicio.comunas.length > 0 && <Typography variant="body2">Atención en: {servicio.comunas.map((c) => c.nombre).join(', ')}</Typography>}
        {servicio.edadMinima > 0 && <Typography variant="body2">Edad mínima: {servicio.edadMinima} años</Typography>}
        <Box sx={{ flexGrow: 1 }} />
        <Button component={RouterLink} to={'/catalogo/servicios/' + servicio.id} state={{ desdeServicios: volverA, desdeProductos }} fullWidth variant="outlined" aria-label={'Ver detalle de ' + servicio.nombre} sx={{ textTransform: 'none' }}>Ver detalle</Button>
      </Stack>
    </Paper>
  )
}

export default function CatalogoServiciosPage() {
  const [parametros, setParametros] = useSearchParams()
  const location = useLocation()
  const volverProductos = regresoAlCatalogo(location.state?.desde)
  const volverA = '/catalogo/servicios' + (parametros.toString() ? '?' + parametros.toString() : '')
  const [intento, setIntento] = React.useState(0)
  const [datos, setDatos] = React.useState({ clave: '', servicios: [], categorias: [], total: 0, totalPaginas: 0, error: '' })
  const filtros = leerFiltros(parametros)
  const invalidos = Object.keys(filtros.errores).length > 0
  const consulta = invalidos ? '' : construirConsulta(filtros)
  const clave = consulta + '|' + intento
  const cargando = !invalidos && datos.clave !== clave
  const error = datos.clave === clave ? datos.error : ''
  const visibles = !invalidos && !cargando && !error ? datos.servicios : []
  const hayFiltros = Boolean(filtros.q || filtros.categoria || filtros.precioMinTexto || filtros.precioMaxTexto || filtros.calificacion || filtros.orden !== 'recientes' || invalidos)
  const categorias = [...datos.categorias]
  if (filtros.categoria && !categorias.some((c) => String(c.id) === filtros.categoria)) categorias.unshift({ id: filtros.categoria, nombre: 'Categoría ' + filtros.categoria })

  React.useEffect(() => { window.scrollTo(0, 0) }, [])
  React.useEffect(() => {
    if (invalidos) return undefined
    const controlador = new AbortController()
    let vigente = true
    const temporizador = setTimeout(async () => {
      try {
        const pagina = await consultarServiciosPublicos(consulta, { signal: controlador.signal })
        if (!vigente || controlador.signal.aborted) return
        setDatos({ ...pagina, clave, error: '' })
      } catch (fallo) {
        if (!vigente || controlador.signal.aborted) return
        setDatos((antes) => ({ ...antes, clave, servicios: [], total: 0, totalPaginas: 0, error: fallo.message || 'No pudimos cargar los servicios.' }))
      }
    }, 250)
    return () => { vigente = false; clearTimeout(temporizador); controlador.abort() }
  }, [consulta, clave, invalidos])

  const cambiar = (campo, valor) => {
    if ((campo === 'precioMin' || campo === 'precioMax') && !/^\d*$/.test(valor)) return
    setParametros((actuales) => actualizarFiltro(actuales, campo, valor), { replace: true, state: { desde: volverProductos } })
  }
  const limpiar = () => setParametros((actuales) => limpiarFiltros(actuales), { replace: true, state: { desde: volverProductos } })

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar title="Catálogo de servicios" />
      <Container component="main" maxWidth="lg" sx={{ py: 3 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 3 }}>
          <Typography component="h1" variant="h4" sx={{ color: 'white', fontWeight: 800 }}>Catálogo de servicios</Typography>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
            <Button component={RouterLink} to={volverProductos} variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>Ver productos</Button>
            <Button component={RouterLink} to="/" variant="contained" sx={{ bgcolor: '#62A7F5', color: '#111', textTransform: 'none' }}>Volver al inicio</Button>
          </Stack>
        </Stack>

        <Paper elevation={0} sx={{ p: 2, mb: 3 }}>
          <TextField fullWidth type="search" label="Buscar servicios" value={filtros.q} onChange={(event) => cambiar('q', event.target.value)}
            error={Boolean(filtros.errores.q)} helperText={filtros.errores.q} slotProps={{ htmlInput: { maxLength: 100 } }} />
        </Paper>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '280px minmax(0, 1fr)' }, gap: 3, alignItems: 'start' }}>
          <PanelFiltros filtros={filtros} categorias={categorias} onCambiar={cambiar} onLimpiar={limpiar} activos={hayFiltros} deshabilitado={false} />
          <Box sx={{ minWidth: 0 }} aria-live="polite" aria-busy={cargando}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 2 }}>
              <Typography data-testid="total-servicios" sx={{ color: 'white' }}>{cargando ? 'Consultando servicios…' : invalidos || error ? '' : datos.total + (datos.total === 1 ? ' servicio encontrado' : ' servicios encontrados')}</Typography>
              <Paper elevation={0} sx={{ p: 1.5 }}>
                <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                  <TextField select size="small" label="Ordenar por" value={filtros.orden} onChange={(e) => cambiar('orden', e.target.value)} sx={{ minWidth: 170 }} error={Boolean(filtros.errores.orden)} helperText={filtros.errores.orden}>
                    <MenuItem value="recientes">Más recientes</MenuItem><MenuItem value="precio_asc">Menor precio</MenuItem><MenuItem value="precio_desc">Mayor precio</MenuItem><MenuItem value="calificacion_desc">Mejor calificación</MenuItem><MenuItem value="nombre_asc">Nombre A–Z</MenuItem>
                  </TextField>
                  <TextField select size="small" label="Por página" value={filtros.tamanoPagina} onChange={(e) => cambiar('tamanoPagina', e.target.value)} sx={{ minWidth: 110 }} error={Boolean(filtros.errores.tamanoPagina)} helperText={filtros.errores.tamanoPagina}>
                    {![6,12,24,48,100].includes(filtros.tamanoPagina) && <MenuItem value={filtros.tamanoPagina}>{filtros.tamanoPagina}</MenuItem>}
                    {[6,12,24,48,100].map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}
                  </TextField>
                </Stack>
              </Paper>
            </Stack>

            {invalidos ? <Alert severity="warning">{Object.values(filtros.errores).join(' ')}</Alert> : cargando ? (
              <Paper role="status" elevation={0} sx={{ p: 5, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}><CircularProgress size={28} aria-label="Cargando servicios" /> Cargando servicios…</Paper>
            ) : error ? (
              <Alert severity="error" action={<Button color="inherit" onClick={() => setIntento((n) => n + 1)}>Reintentar</Button>}>{error}</Alert>
            ) : visibles.length > 0 ? (
              <>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>{visibles.map((s) => <TarjetaServicio key={s.id} servicio={s} volverA={volverA} desdeProductos={volverProductos} />)}</Box>
                {datos.totalPaginas > 1 && <Paper elevation={0} sx={{ p: 2, mt: 3 }}>
                  <Pagination count={datos.totalPaginas} page={datos.pagina} onChange={(_, n) => cambiar('pagina', n)} showFirstButton showLastButton size="small" sx={{ '& ul': { flexWrap: 'wrap', justifyContent: 'center' } }}
                    getItemAriaLabel={(tipo, pagina) => tipo === 'page' ? 'Página ' + pagina : ({ first: 'Primera página', last: 'Última página', previous: 'Página anterior', next: 'Página siguiente' }[tipo])} />
                </Paper>}
              </>
            ) : datos.total > 0 ? (
              <Paper elevation={0} sx={{ p: 3 }}><Typography sx={{ mb: 2 }}>No hay resultados en esta página.</Typography><Button onClick={() => cambiar('pagina', 1)} sx={{ textTransform: 'none' }}>Volver a la primera página</Button></Paper>
            ) : (
              <Paper elevation={0} sx={{ p: 3 }}><Typography>{hayFiltros ? 'No encontramos servicios que coincidan con los filtros.' : 'Todavía no hay servicios publicados.'}</Typography>{hayFiltros && <Button onClick={limpiar} sx={{ mt: 2, textTransform: 'none' }}>Limpiar filtros</Button>}</Paper>
            )}
          </Box>
        </Box>
      </Container>
    </Box>
  )
}
