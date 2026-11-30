import * as React from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Alert, Box, Button, Chip, CircularProgress, Paper, Rating, Stack, Typography } from '@mui/material'
import { pesos, recordarProductosConsultados } from './catalogo.js'
import { consultarProductosRelacionados } from './productosRelacionados.js'

export default function ProductosRelacionados({ productoId, volverA }) {
  const [intento, setIntento] = React.useState(0)
  const [datos, setDatos] = React.useState({ clave: '', productos: [], error: '' })
  const clave = productoId + '|' + intento
  const cargando = datos.clave !== clave

  React.useEffect(() => {
    const controlador = new AbortController()
    let vigente = true
    consultarProductosRelacionados(productoId, { signal: controlador.signal }).then((productos) => {
      if (!vigente || controlador.signal.aborted) return
      recordarProductosConsultados(productos)
      setDatos({ clave, productos, error: '' })
    }).catch((error) => {
      if (!vigente || controlador.signal.aborted) return
      setDatos({ clave, productos: [], error: error.message || 'No pudimos cargar los productos relacionados.' })
    })
    return () => { vigente = false; controlador.abort() }
  }, [productoId, clave])

  return (
    <Paper component="section" aria-labelledby="titulo-relacionados" elevation={0} sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
      <Typography id="titulo-relacionados" component="h2" variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Productos relacionados</Typography>
      {cargando ? (
        <Stack direction="row" role="status" spacing={2} sx={{ alignItems: 'center' }}>
          <CircularProgress size={22} aria-label="Cargando productos relacionados" />
          <Typography>Cargando productos relacionados…</Typography>
        </Stack>
      ) : datos.error ? (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Alert severity="warning" sx={{ width: '100%' }}>{datos.error}</Alert>
          <Button onClick={() => setIntento((valor) => valor + 1)} sx={{ textTransform: 'none' }}>Reintentar</Button>
        </Stack>
      ) : datos.productos.length === 0 ? (
        <Typography color="text.secondary">No hay productos relacionados disponibles.</Typography>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
          {datos.productos.map((producto) => (
            <Paper key={producto.id} component="article" aria-labelledby={'relacionado-' + producto.id} variant="outlined" sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
              <Box sx={{ bgcolor: '#EEF5FD', aspectRatio: '4 / 3', display: 'grid', placeItems: 'center' }}><Typography variant="body2" sx={{ color: '#52677E' }}>Sin imagen</Typography></Box>
              <Stack spacing={1} sx={{ p: 2, flex: 1, overflowWrap: 'anywhere' }}>
                <Typography variant="caption" sx={{ color: '#1F66AE', fontWeight: 700 }}>{producto.categoria}</Typography>
                <Typography id={'relacionado-' + producto.id} component="h3" sx={{ fontWeight: 700, fontSize: 18 }}>{producto.nombre}</Typography>
                {producto.vendedor && <Typography variant="body2" color="text.secondary">Por {producto.vendedor}</Typography>}
                {producto.tieneVariantes && <Typography variant="caption" color="text.secondary">Con variantes · Precio de publicación</Typography>}
                <Typography sx={{ color: '#1F66AE', fontWeight: 800, fontSize: 23 }}>{pesos(producto.precio)}</Typography>
                {producto.precioAnterior > producto.precio && <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
                  <Typography variant="body2" sx={{ textDecoration: 'line-through', color: 'text.secondary' }}>{pesos(producto.precioAnterior)}</Typography>
                  <Chip label="En oferta" size="small" color="error" />
                </Stack>}
                {producto.calificacion === null ? <Typography variant="body2" color="text.secondary">Sin calificaciones</Typography> : (
                  <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Rating readOnly size="small" value={producto.calificacion} precision={0.5} getLabelText={(valor) => valor + ' de 5 estrellas'} />
                    <Typography variant="body2">{producto.calificacion.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} / 5</Typography>
                  </Stack>
                )}
                <Typography variant="body2" sx={{ color: producto.stock > 0 ? '#24713B' : '#B3261E', fontWeight: 600 }}>{producto.stock > 0 ? 'Disponible' : 'Sin stock'}</Typography>
                <Box sx={{ flexGrow: 1 }} />
                <Button fullWidth component={RouterLink} to={'/catalogo/' + producto.id} state={{ desde: volverA }} variant="outlined" aria-label={'Ver detalle de ' + producto.nombre} sx={{ textTransform: 'none' }}>Ver detalle</Button>
              </Stack>
            </Paper>
          ))}
        </Box>
      )}
    </Paper>
  )
}
