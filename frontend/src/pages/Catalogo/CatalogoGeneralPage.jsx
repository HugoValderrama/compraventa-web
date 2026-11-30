import * as React from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  MenuItem,
  Paper,
  Pagination,
  Rating,
  Snackbar,
  Stack,
  SvgIcon,
  TextField,
  Typography,
} from '@mui/material'
import TopNavBar from '../../components/organisms/TopNavBar'
import {
  actualizarFiltro,
  construirConsulta,
  consultarCatalogo,
  leerFiltros,
  limpiarFiltros,
  pesos,
  recordarProductosConsultados,
} from './catalogo.js'
import {
  cargarDeseos,
  guardarDeseoApi,
  obtenerDeseosApi,
  quitarDeseoApi,
  suscribirDeseos,
} from '../ListaDeseos/listaDeseos.js'
import { agregarAlCarrito, cargarCarrito, suscribirCarrito } from '../Carrito/carrito.js'

// Coloca este archivo y catalogo.js juntos en src/pages/Catalogo/.
const AZUL = '#62A7F5'

function ImagenProducto({ producto }) {
  const [imagenFallida, setImagenFallida] = React.useState('')
  const mostrarImagen = producto.imagen && producto.imagen !== imagenFallida

  return (
    <Box sx={{ aspectRatio: '4 / 3', bgcolor: '#EEF5FD', display: 'grid', placeItems: 'center' }}>
      {mostrarImagen ? (
        <Box
          component="img"
          src={producto.imagen}
          alt={producto.nombre}
          loading="lazy"
          onError={() => setImagenFallida(producto.imagen)}
          sx={{ width: '100%', height: '100%', objectFit: 'cover', minHeight: 0 }}
        />
      ) : (
        <Typography variant="body2" sx={{ color: '#52677E', p: 2 }}>
          Sin imagen
        </Typography>
      )}
    </Box>
  )
}

function TarjetaProducto({ producto, guardado, onGuardar, deseosDeshabilitados, onAgregar, carritoDeshabilitado, volverA }) {
  const tieneDescuento = producto.precioAnterior > producto.precio
  const porcentaje = tieneDescuento
    ? Math.round((1 - producto.precio / producto.precioAnterior) * 100)
    : 0

  return (
    <Paper component="article" elevation={0} sx={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <ImagenProducto producto={producto} />

      <Stack spacing={1} sx={{ p: 2, flex: 1, overflowWrap: 'anywhere' }}>
        <Typography variant="caption" sx={{ color: '#1F66AE', fontWeight: 700 }}>
          {producto.categoria}
        </Typography>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700 }}>
          {producto.nombre}
        </Typography>
        {producto.vendedor && (
          <Typography variant="body2" color="text.secondary">Por {producto.vendedor}</Typography>
        )}

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
          <Typography sx={{ color: '#1F66AE', fontWeight: 800, fontSize: 23 }}>
            {pesos(producto.precio)}
          </Typography>
          {tieneDescuento && <Chip label={'-' + porcentaje + '%'} size="small" color="error" />}
        </Stack>
        {tieneDescuento && (
          <Typography variant="body2" sx={{ color: 'text.secondary', textDecoration: 'line-through' }}>
            {pesos(producto.precioAnterior)}
          </Typography>
        )}

        {producto.calificacion === null ? (
          <Typography variant="body2" color="text.secondary">Sin calificaciones</Typography>
        ) : (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Rating
              value={producto.calificacion}
              readOnly
              precision={0.5}
              size="small"
              getLabelText={(valor) => valor + ' de 5 estrellas'}
            />
            <Typography variant="body2">{producto.calificacion.toFixed(1)} / 5</Typography>
          </Stack>
        )}

        {producto.descripcion && (
          <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {producto.descripcion}
          </Typography>
        )}

        <Typography variant="body2" sx={{ pt: 1, color: producto.stock > 0 ? '#24713B' : '#B3261E', fontWeight: 600 }}>
          {producto.stock > 0 ? 'Disponible' : 'Sin stock'}
        </Typography>
        <Button fullWidth component={RouterLink} to={'/catalogo/' + producto.id} state={{ desde: volverA }}
          variant="outlined" aria-label={'Ver detalle de ' + producto.nombre} sx={{ textTransform: 'none' }}>
          Ver detalle
        </Button>
        {producto.tieneVariantes && <Typography variant="caption">Disponible en distintas variantes</Typography>}
        <Button fullWidth variant="contained" disabled={producto.stock === 0 || producto.tieneVariantes || carritoDeshabilitado} onClick={() => onAgregar(producto.id)} sx={{ textTransform: 'none' }}>
          Agregar al carrito
        </Button>
        <Button
          fullWidth
          variant={guardado ? 'contained' : 'outlined'}
          onClick={() => onGuardar(producto.id)}
          disabled={deseosDeshabilitados}
          aria-pressed={guardado}
          aria-label={(guardado ? 'Quitar de deseos: ' : 'Guardar en deseos: ') + producto.nombre}
          startIcon={
            <SvgIcon viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21 3.4 12.6a5.5 5.5 0 0 1 7.8-7.8L12 5.6l.8-.8a5.5 5.5 0 0 1 7.8 7.8Z" fill={guardado ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            </SvgIcon>
          }
          sx={{ textTransform: 'none' }}
        >
          {guardado ? 'Guardado' : 'Guardar en deseos'}
        </Button>
      </Stack>
    </Paper>
  )
}

export function PanelFiltros({ filtros, categorias, onCambiar, onLimpiar, activos, deshabilitado }) {
  return (
    <Paper component="aside" aria-label="Filtros del catálogo" elevation={0} sx={{ p: 2.5, alignSelf: 'start', position: { md: 'sticky' }, top: 24 }}>
      <Stack spacing={2.5}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700 }}>Filtros</Typography>

        <TextField
          select
          label="Categoría"
          size="small"
          fullWidth
          value={filtros.categoria}
          onChange={(event) => onCambiar('categoriaId', event.target.value)}
          error={Boolean(filtros.errores.categoria)}
          helperText={filtros.errores.categoria}
          disabled={deshabilitado}
        >
          <MenuItem value="">Todas las categorías</MenuItem>
          {categorias.map((categoria) => <MenuItem key={categoria.id} value={String(categoria.id)}>{categoria.nombre}</MenuItem>)}
        </TextField>

        <Box>
          <Typography sx={{ fontWeight: 600, mb: 1.5 }}>Precio</Typography>
          <Stack spacing={2}>
            <TextField
              label="Mínimo (CLP)"
              size="small"
              fullWidth
              value={filtros.precioMinTexto}
              onChange={(event) => onCambiar('precioMin', event.target.value)}
              error={Boolean(filtros.errores.precioMin)}
              helperText={filtros.errores.precioMin}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              disabled={deshabilitado}
            />
            <TextField
              label="Máximo (CLP)"
              size="small"
              fullWidth
              value={filtros.precioMaxTexto}
              onChange={(event) => onCambiar('precioMax', event.target.value)}
              error={Boolean(filtros.errores.precioMax)}
              helperText={filtros.errores.precioMax}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              disabled={deshabilitado}
            />
          </Stack>
        </Box>

        <TextField
          select
          label="Calificación mínima"
          size="small"
          fullWidth
          value={filtros.calificacion || ''}
          onChange={(event) => onCambiar('calificacion', event.target.value)}
          error={Boolean(filtros.errores.calificacion)}
          helperText={filtros.errores.calificacion}
          disabled={deshabilitado}
        >
          <MenuItem value="">Todas las calificaciones</MenuItem>
          {filtros.calificacion > 0 && !Number.isInteger(filtros.calificacion) && (
            <MenuItem value={filtros.calificacion}>{filtros.calificacion.toLocaleString('es-CL')} estrellas o más</MenuItem>
          )}
          {[5, 4, 3, 2, 1].map((valor) => (
            <MenuItem key={valor} value={valor}>
              {valor === 5 ? '5 estrellas' : valor + (valor === 1 ? ' estrella o más' : ' estrellas o más')}
            </MenuItem>
          ))}
        </TextField>

        <Button variant="outlined" onClick={onLimpiar} disabled={!activos || deshabilitado} sx={{ textTransform: 'none' }}>
          Limpiar filtros
        </Button>
      </Stack>
    </Paper>
  )
}

export default function CatalogoGeneralPage() {
  const [datos, setDatos] = React.useState({ clave: '', productos: [], categorias: [], total: 0, totalPaginas: 0, error: '' })
  const [intento, setIntento] = React.useState(0)
  const [deseos, setDeseos] = React.useState(() => cargarDeseos())
  const [carrito, setCarrito] = React.useState(() => cargarCarrito())
  const [avisoDeseos, setAvisoDeseos] = React.useState(null)
  const [parametros, setParametros] = useSearchParams()
  const filtros = leerFiltros(parametros)
  const filtrosInvalidos = Object.keys(filtros.errores).length > 0
  const consulta = filtrosInvalidos ? '' : construirConsulta(filtros)
  const clave = consulta + '|' + intento
  const cargando = !filtrosInvalidos && datos.clave !== clave
  const error = datos.clave === clave ? datos.error : ''
  const visibles = !cargando && !error && !filtrosInvalidos ? datos.productos : []
  const categorias = [...datos.categorias]
  const hayFiltros = Boolean(filtros.q || filtros.categoria || filtros.precioMinTexto || filtros.precioMaxTexto || filtros.calificacion || filtros.orden !== 'recientes' || filtrosInvalidos)
  const idsDeseos = new Set(deseos.items.flatMap((item) => [String(item.id), String(item.idBien)]))
  const volverA = '/catalogo' + (parametros.toString() ? '?' + parametros.toString() : '')

  React.useEffect(() => {
    obtenerDeseosApi()
      .then(() => setDeseos(cargarDeseos()))
      .catch(() => {})
  }, [])

  if (filtros.categoria && !categorias.some((categoria) => String(categoria.id) === filtros.categoria)) {
    categorias.unshift({ id: filtros.categoria, nombre: 'Categoría ' + filtros.categoria })
  }

  React.useEffect(() => {
    if (filtrosInvalidos) return undefined
    const controlador = new AbortController()
    let vigente = true
    // Evita una petición por cada pulsación; los filtros y las páginas los resuelve la API.
    const temporizador = setTimeout(async () => {
      try {
        const pagina = await consultarCatalogo(consulta, { signal: controlador.signal })
        if (!vigente || controlador.signal.aborted) return
        recordarProductosConsultados(pagina.productos)
        setDatos({ ...pagina, clave, error: '' })
      } catch (fallo) {
        if (!vigente || controlador.signal.aborted) return
        setDatos((anteriores) => ({ ...anteriores, clave, productos: [], total: 0, totalPaginas: 0,
          error: fallo.message || 'No pudimos cargar el catálogo. Intenta nuevamente.' }))
      }
    }, 250)
    return () => {
      vigente = false
      clearTimeout(temporizador)
      controlador.abort()
    }
  }, [consulta, clave, filtrosInvalidos])

  React.useEffect(() => suscribirDeseos(() => setDeseos(cargarDeseos())), [])
  React.useEffect(() => suscribirCarrito(() => setCarrito(cargarCarrito())), [])

  const agregar = (id) => {
    try {
      setCarrito(agregarAlCarrito(id))
      setAvisoDeseos({ mensaje: 'Producto añadido al carrito.', severidad: 'success' })
    } catch (error) {
      setAvisoDeseos({ mensaje: error.message, severidad: 'error' })
    }
  }

  const alternarDeseo = async (id) => {
    try {
      const guardado = idsDeseos.has(String(id))
      const idNumerico = Number(String(id).replace(/^(producto|servicio)-/, ''))

      if (guardado) {
        await quitarDeseoApi(idNumerico, 'producto')
      } else {
        await guardarDeseoApi(idNumerico, 'producto')
      }

      // Refresca la lista desde PostgreSQL y actualiza el botón
      await obtenerDeseosApi()
      setDeseos(cargarDeseos())

      setAvisoDeseos({
        mensaje: guardado ? 'Producto eliminado de tus deseos.' : 'Producto guardado en tus deseos.',
        severidad: 'success',
      })
    } catch (error) {
      // Si el backend dice que el producto está inactivo o no hay sesión, muestra la alerta roja
      setAvisoDeseos({ mensaje: error.message, severidad: 'error' })
    }
  }

  const cambiar = (campo, valor) => {
    const esPrecio = campo === 'precioMin' || campo === 'precioMax'
    if (esPrecio && !/^\d*$/.test(valor)) return

    setParametros((actuales) => actualizarFiltro(actuales, campo, valor), { replace: true })
  }

  const limpiar = () => {
    setParametros((actuales) => limpiarFiltros(actuales), { replace: true })
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar />

      <Container component="main" maxWidth="lg" sx={{ py: 3 }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 3 }}>
          <Typography component="h1" variant="h5" sx={{ color: 'white', fontWeight: 700 }}>Catálogo general</Typography>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
            <Button component={RouterLink} to="/catalogo/servicios" state={{ desde: volverA }} variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>
              Ver servicios
            </Button>
            <Button component={RouterLink} to="/carrito" variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>
              {'Mi carrito' + (carrito.error ? '' : ' (' + carrito.items.length + ')')}
            </Button>
            <Button component={RouterLink} to="/lista-deseos" variant="contained" sx={{ bgcolor: 'white', color: '#3026A6', textTransform: 'none' }}>
              {'Lista de deseos' + (deseos.error ? '' : ' (' + deseos.items.length + ')')}
            </Button>
            <Button component={RouterLink} to="/" variant="contained" sx={{ bgcolor: AZUL, color: '#111', textTransform: 'none' }}>
              Volver al inicio
            </Button>
          </Stack>
        </Stack>

        <Paper elevation={0} sx={{ p: 1.5, mb: 3 }}>
          <TextField
            label="Buscar productos"
            placeholder="Nombre o descripción"
            type="search"
            size="small"
            fullWidth
            value={filtros.q}
            onChange={(event) => cambiar('q', event.target.value)}
            error={Boolean(filtros.errores.q)}
            helperText={filtros.errores.q}
          />
        </Paper>

        {deseos.error && (
          <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => setDeseos(cargarDeseos())}>Reintentar</Button>}>
            {deseos.error}
          </Alert>
        )}
        {carrito.error && (
          <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => setCarrito(cargarCarrito())}>Reintentar</Button>}>
            {carrito.error}
          </Alert>
        )}

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px minmax(0, 1fr)' }, gap: 3, alignItems: 'start' }}>
            <PanelFiltros filtros={filtros} categorias={categorias} onCambiar={cambiar} onLimpiar={limpiar} activos={hayFiltros} deshabilitado={false} />

            <Box component="section" aria-label="Productos del catálogo" aria-busy={cargando} sx={{ minWidth: 0 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}>
                <Typography aria-live="polite" sx={{ color: 'white' }}>
                  {filtrosInvalidos ? 'Revisa los filtros seleccionados' : cargando ? 'Cargando productos…' : error ? 'Catálogo no disponible' : datos.total + (datos.total === 1 ? ' producto encontrado' : ' productos encontrados')}
                </Typography>
                <Paper elevation={0} sx={{ p: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <TextField select label="Ordenar por" size="small" value={filtros.orden}
                    onChange={(event) => cambiar('orden', event.target.value)}
                    error={Boolean(filtros.errores.orden)} sx={{ minWidth: 155 }}>
                    <MenuItem value="recientes">Más recientes</MenuItem>
                    <MenuItem value="precio_asc">Menor precio</MenuItem>
                    <MenuItem value="precio_desc">Mayor precio</MenuItem>
                    <MenuItem value="calificacion_desc">Mejor calificación</MenuItem>
                    <MenuItem value="nombre_asc">Nombre</MenuItem>
                  </TextField>
                  <TextField select label="Por página" size="small" value={filtros.tamanoPagina}
                    onChange={(event) => cambiar('tamanoPagina', event.target.value)} sx={{ minWidth: 100 }}>
                    {[...new Set([12, 24, 48, 100, filtros.tamanoPagina])].sort((a, b) => a - b)
                      .map((cantidad) => <MenuItem key={cantidad} value={cantidad}>{cantidad}</MenuItem>)}
                  </TextField>
                </Paper>
              </Stack>

              {filtrosInvalidos ? (
                <Alert severity="warning" action={<Button color="inherit" onClick={limpiar}>Limpiar filtros</Button>}>
                  {[...new Set(Object.values(filtros.errores))].join(' ')}
                </Alert>
              ) : cargando ? (
                <Paper role="status" elevation={0} sx={{ p: 4, display: 'flex', gap: 2, justifyContent: 'center', alignItems: 'center' }}>
                  <CircularProgress size={26} aria-label="Cargando catálogo" /> Cargando catálogo…
                </Paper>
              ) : error ? (
                <Alert severity="error" action={<Button color="inherit" onClick={() => setIntento((valor) => valor + 1)}>Reintentar</Button>}>
                  {error}
                </Alert>
              ) : visibles.length > 0 ? (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 2.5 }}>
                  {visibles.map((producto) => (
                    <TarjetaProducto key={producto.id} producto={producto} guardado={idsDeseos.has(String(producto.id))} onGuardar={alternarDeseo} deseosDeshabilitados={Boolean(deseos.error)} onAgregar={agregar} carritoDeshabilitado={Boolean(carrito.error)} volverA={volverA} />
                  ))}
                </Box>
              ) : (
                <Paper elevation={0} sx={{ p: 3 }}>
                  <Typography sx={{ mb: 1 }}>
                    {datos.total > 0 && filtros.pagina > datos.totalPaginas ? 'Esta página no tiene productos.' : hayFiltros ? 'No encontramos productos que coincidan con los filtros.' : 'Todavía no hay productos publicados.'}
                  </Typography>
                  {hayFiltros && <Button onClick={limpiar} sx={{ textTransform: 'none' }}>Limpiar filtros</Button>}
                  {filtros.pagina > 1 && <Button onClick={() => cambiar('pagina', 1)} sx={{ textTransform: 'none' }}>Volver a la primera página</Button>}
                </Paper>
              )}
              {!filtrosInvalidos && !cargando && !error && datos.totalPaginas > 1 && filtros.pagina <= datos.totalPaginas && (
                <Paper elevation={0} sx={{ p: 2, mt: 3, display: 'flex', justifyContent: 'center' }}>
                  <Pagination count={datos.totalPaginas} page={filtros.pagina}
                    onChange={(_event, pagina) => cambiar('pagina', pagina)}
                    siblingCount={0} boundaryCount={1} color="primary" size="small"
                    getItemAriaLabel={(tipo, pagina, seleccionada) => tipo === 'page'
                      ? (seleccionada ? 'Página actual, ' : 'Ir a página ') + pagina
                      : tipo === 'next' ? 'Página siguiente' : tipo === 'previous' ? 'Página anterior' : tipo === 'first' ? 'Primera página' : 'Última página'} />
                </Paper>
              )}
            </Box>
          </Box>
      </Container>
      <Snackbar open={Boolean(avisoDeseos)} autoHideDuration={4000} onClose={() => setAvisoDeseos(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={avisoDeseos?.severidad ?? 'success'} variant="filled" onClose={() => setAvisoDeseos(null)}>{avisoDeseos?.mensaje ?? ''}</Alert>
      </Snackbar>
    </Box>
  )
}
