import * as React from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import {
  Alert, Box, Button, Chip, CircularProgress, Container, Divider, Paper, Rating,
  Snackbar, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material'
import ComunidadPublicacion from '../../components/organisms/ComunidadPublicacion'
import TopNavBar from '../../components/organisms/TopNavBar'
import { pesos, recordarProductosConsultados } from './catalogo.js'
import { caracteristicasProducto, consultarDetalleProducto, fechaProducto, leerIdProducto, regresoAlCatalogo } from './detalleProducto.js'
import { agregarAlCarrito, cargarCarrito, suscribirCarrito } from '../Carrito/carrito.js'
import { cargarDeseos, guardarDeseo, quitarDeseo, suscribirDeseos } from '../ListaDeseos/listaDeseos.js'
import ProductosRelacionados from './ProductosRelacionados.jsx'

function Caracteristicas({ datos }) {
  const filas = caracteristicasProducto(datos)
  return (
    <Paper component="section" aria-labelledby="titulo-caracteristicas" elevation={0} sx={{ p: 3 }}>
      <Typography id="titulo-caracteristicas" component="h2" variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Características</Typography>
      {filas.length ? (
        <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(120px, 1fr) 2fr' }, columnGap: 3 }}>
          {filas.map((fila, indice) => (
            <React.Fragment key={fila.nombre + indice}>
              <Typography component="dt" sx={{ fontWeight: 600, py: { xs: 0.5, sm: 1 }, borderBottom: { sm: '1px solid' }, borderColor: { sm: 'divider' }, overflowWrap: 'anywhere' }}>{fila.nombre}</Typography>
              <Typography component="dd" sx={{ m: 0, pb: 1, pt: { sm: 1 }, borderBottom: '1px solid', borderColor: 'divider', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{fila.valor}</Typography>
            </React.Fragment>
          ))}
        </Box>
      ) : <Typography color="text.secondary">Sin características adicionales.</Typography>}
    </Paper>
  )
}

function Variantes({ variantes }) {
  if (!variantes.length) return null
  return (
    <Paper component="section" aria-labelledby="titulo-variantes" elevation={0} sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
      <Typography id="titulo-variantes" component="h2" variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Variantes disponibles</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>Cada variante tiene su propio precio y disponibilidad.</Typography>
      <TableContainer tabIndex={0} role="region" aria-label="Opciones del producto" sx={{ maxWidth: '100%', overflowX: 'auto' }}>
        <Table size="small" aria-label="Variantes del producto">
          <TableHead><TableRow>
            {['SKU', 'Talla', 'Color', 'Material', 'Precio', 'Disponibilidad'].map((nombre) => <TableCell key={nombre} sx={{ fontWeight: 700 }}>{nombre}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>
            {variantes.map((variante) => (
              <TableRow key={variante.id}>
                <TableCell component="th" scope="row">{variante.sku}</TableCell>
                <TableCell>{variante.talla || 'Sin especificar'}</TableCell>
                <TableCell>{variante.color || 'Sin especificar'}</TableCell>
                <TableCell>{variante.material || 'Sin especificar'}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{pesos(variante.precioVariante)}</TableCell>
                <TableCell>{variante.disponible ? variante.stockDisponible.toLocaleString('es-CL') + ' unidades' : 'Sin stock'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  )
}

export default function DetalleProductoPage() {
  const { id: parametroId } = useParams()
  const location = useLocation()
  const id = leerIdProducto(parametroId)
  const volverA = regresoAlCatalogo(location.state?.desde)
  const [intento, setIntento] = React.useState(0)
  const [datos, setDatos] = React.useState({ clave: '', detalle: null, error: '', estado: 0 })
  const [carrito, setCarrito] = React.useState(() => cargarCarrito())
  const [deseos, setDeseos] = React.useState(() => cargarDeseos())
  const [aviso, setAviso] = React.useState(null)
  const clave = (id || parametroId || '') + '|' + intento
  const cargando = Boolean(id) && datos.clave !== clave
  const error = !id ? 'El identificador del producto no es válido.' : datos.clave === clave ? datos.error : ''
  const estado = !id ? 400 : datos.estado
  const detalle = !cargando && !error && datos.clave === clave ? datos.detalle : null
  const producto = detalle?.producto
  const guardado = Boolean(producto && deseos.items.some((item) => item.id === producto.id))

  React.useEffect(() => { window.scrollTo(0, 0) }, [id])

  React.useEffect(() => {
    if (!id) return undefined
    const controlador = new AbortController()
    let vigente = true
    consultarDetalleProducto(id, { signal: controlador.signal }).then((respuesta) => {
      if (!vigente || controlador.signal.aborted) return
      recordarProductosConsultados([respuesta.producto])
      setDatos({ clave, detalle: respuesta, error: '', estado: 200 })
    }).catch((fallo) => {
      if (!vigente || controlador.signal.aborted) return
      setDatos({ clave, detalle: null, error: fallo.message || 'No pudimos cargar el producto.', estado: fallo.estado || 0 })
    })
    return () => { vigente = false; controlador.abort() }
  }, [id, clave])

  React.useEffect(() => suscribirCarrito(() => setCarrito(cargarCarrito())), [])
  React.useEffect(() => suscribirDeseos(() => setDeseos(cargarDeseos())), [])

  const agregar = () => {
    try {
      setCarrito(agregarAlCarrito(producto.id))
      setAviso({ severidad: 'success', mensaje: 'Producto añadido al carrito.' })
    } catch (fallo) { setAviso({ severidad: 'error', mensaje: fallo.message }) }
  }
  const alternarDeseo = () => {
    try {
      const actuales = cargarDeseos()
      if (actuales.error) throw new Error(actuales.error)
      const existe = actuales.items.some((item) => item.id === producto.id)
      setDeseos(existe ? quitarDeseo(producto.id) : guardarDeseo(producto.id))
      setAviso({ severidad: 'success', mensaje: existe ? 'Producto eliminado de tus deseos.' : 'Producto guardado en tus deseos.' })
    } catch (fallo) { setAviso({ severidad: 'error', mensaje: fallo.message }) }
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar title="Detalle del producto" />
      <Container component="main" maxWidth="lg" sx={{ py: 3 }}>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', justifyContent: 'space-between', mb: 3 }}>
          <Button component={RouterLink} to={volverA} variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>Volver al catálogo</Button>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
            <Button component={RouterLink} to="/carrito" variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>{'Mi carrito' + (carrito.error ? '' : ' (' + carrito.items.length + ')')}</Button>
            <Button component={RouterLink} to="/lista-deseos" variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>{'Lista de deseos' + (deseos.error ? '' : ' (' + deseos.items.length + ')')}</Button>
          </Stack>
        </Stack>
        <Box aria-live="polite" aria-busy={cargando}>
          {cargando ? (
            <Paper role="status" elevation={0} sx={{ p: 5, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
              <CircularProgress size={28} aria-label="Cargando producto" /> Cargando producto…
            </Paper>
          ) : error ? (
            <Paper elevation={0} sx={{ p: 3 }}>
              <Typography component="h1" variant="h5" sx={{ mb: 2, fontWeight: 700 }}>{estado === 404 ? 'Producto no disponible' : estado === 400 ? 'Producto inválido' : 'No pudimos mostrar el producto'}</Typography>
              <Alert severity={estado === 404 || estado === 400 ? 'info' : 'error'}>{error}</Alert>
              {id && <Button onClick={() => setIntento((valor) => valor + 1)} sx={{ mt: 2, textTransform: 'none' }}>Reintentar</Button>}
            </Paper>
          ) : producto && (
            <Stack spacing={3}>
              <Paper component="article" aria-labelledby="nombre-producto" elevation={0} sx={{ p: { xs: 2, sm: 3 }, overflow: 'hidden' }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: 3 }}>
                  <Box sx={{ bgcolor: '#EEF5FD', aspectRatio: '4 / 3', display: 'grid', placeItems: 'center', borderRadius: 1 }}><Typography sx={{ color: '#52677E' }}>Sin imagen</Typography></Box>
                  <Stack spacing={2} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                      {producto.categorias.length ? producto.categorias.map((categoria) => <Chip key={categoria.id} label={categoria.nombre} size="small" />) : <Typography variant="caption" color="text.secondary">Sin categoría</Typography>}
                    </Stack>
                    <Typography id="nombre-producto" component="h1" variant="h4" sx={{ fontWeight: 700 }}>{producto.nombre}</Typography>
                    {producto.emprendedorId && <Button component={RouterLink} to={`/tiendas/${encodeURIComponent(producto.emprendedorId)}`} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>Ver tienda: {producto.vendedor || producto.tiendaNombre}</Button>}
                    {producto.calificacion === null ? <Typography color="text.secondary">Sin calificaciones</Typography> : (
                      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Rating readOnly value={producto.calificacion} precision={0.5} getLabelText={(valor) => valor + ' de 5 estrellas'} />
                        <Typography>{producto.calificacion.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} / 5</Typography>
                        <Typography color="text.secondary">({producto.totalResenas} {producto.totalResenas === 1 ? 'reseña' : 'reseñas'})</Typography>
                      </Stack>
                    )}
                    <Box>
                      {producto.tieneVariantes && <Typography variant="body2" color="text.secondary">Precio de publicación</Typography>}
                      <Typography aria-label="Precio del producto" sx={{ fontSize: 32, color: '#1F66AE', fontWeight: 800 }}>{pesos(producto.precio)}</Typography>
                      {producto.precioAnterior > producto.precio && <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Typography sx={{ textDecoration: 'line-through', color: 'text.secondary' }}>{pesos(producto.precioAnterior)}</Typography><Chip label="En oferta" color="error" size="small" />
                      </Stack>}
                    </Box>
                    <Typography sx={{ whiteSpace: 'pre-wrap' }}>{producto.descripcion || 'Sin descripción adicional.'}</Typography>
                    <Typography sx={{ color: producto.stock > 0 ? '#24713B' : '#B3261E', fontWeight: 700 }}>{producto.stock > 0 ? 'Disponible · ' + producto.stock.toLocaleString('es-CL') + (producto.stock === 1 ? ' unidad' : ' unidades') : 'Sin stock'}</Typography>
                    {producto.edadMinima > 0 && <Typography variant="body2">Edad mínima: {producto.edadMinima} años</Typography>}
                    {carrito.error && <Alert severity="warning" action={<Button color="inherit" onClick={() => setCarrito(cargarCarrito())}>Reintentar</Button>}>{carrito.error}</Alert>}
                    {deseos.error && <Alert severity="warning" action={<Button color="inherit" onClick={() => setDeseos(cargarDeseos())}>Reintentar</Button>}>{deseos.error}</Alert>}
                    {!producto.tieneVariantes && <Button variant="contained" onClick={agregar} disabled={producto.stock === 0 || Boolean(carrito.error)} sx={{ textTransform: 'none' }}>Agregar al carrito</Button>}
                    <Button variant={guardado ? 'contained' : 'outlined'} onClick={alternarDeseo} disabled={Boolean(deseos.error)} aria-pressed={guardado} sx={{ textTransform: 'none' }}>{guardado ? 'Quitar de deseos' : 'Guardar en deseos'}</Button>
                    <Divider />
                    <Typography variant="body2" color="text.secondary">Publicado el {fechaProducto(producto.fechaPublicacion)}</Typography>
                    {detalle.fechaFin && <Typography variant="body2" color="text.secondary">Disponible hasta el {fechaProducto(detalle.fechaFin)}</Typography>}
                  </Stack>
                </Box>
              </Paper>
              <Caracteristicas datos={detalle.caracteristicas} />
              <Variantes variantes={detalle.variantes} />
              <ComunidadPublicacion key={id} tipo="producto" publicacionId={Number(id)} emprendedorId={producto.emprendedorId} onResena={() => setIntento(n => n + 1)} />
              <ProductosRelacionados key={producto.id} productoId={producto.id} volverA={volverA} />
            </Stack>
          )}
        </Box>
      </Container>
      <Snackbar open={Boolean(aviso)} autoHideDuration={4000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert variant="filled" severity={aviso?.severidad || 'success'} onClose={() => setAviso(null)}>{aviso?.mensaje || ''}</Alert>
      </Snackbar>
    </Box>
  )
}
