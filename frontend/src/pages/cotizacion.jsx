import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import TopNavBar from '../components/organisms/TopNavBar'
import { apiFetch, descargarArchivo } from '../services/api'
import { hoyISO } from '../utils/formatos'

// TODO: reemplazar por el catálogo real cuando exista su endpoint.
// Los id son los de la base de datos; el precio real lo toma el backend.
const CATALOGO = [
  { id: 1, nombre: 'Polera Deportiva', tipo: 'producto', precioUnitario: 15000 },
]

// Estado de la API -> estado que muestra la pantalla
const ESTADO_DESDE_API = {
  Solicitada: 'Pendiente',
  Respondida: 'Respondida',
  'Aceptada por el cliente': 'Aceptada',
  Expirada: 'Expirada',
}

const COLORES = {
  Pendiente: 'warning',
  Respondida: 'info',
  Aceptada: 'success',
  Expirada: 'default',
}

const pesos = (valor) =>
  valor.toLocaleString('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  })

// 'aaaa-mm-dd' -> 'dd-mm-aaaa'
function fecha(iso) {
  if (!iso) return ''
  const [anio, mes, dia] = iso.split('-')
  return `${dia}-${mes}-${anio}`
}

const clave = (item) => `${item.tipo}-${item.id}`

function aCotizacion(c) {
  return {
    id: c.id,
    estado: ESTADO_DESDE_API[c.estado] ?? c.estado,
    fechaEmision: c.fecha,
    fechaExpiracion: c.validez,
    emprendedor: c.emprendedorNombre,
    items: c.items,
  }
}

// Si ya pasó la fecha de validez se muestra como expirada, aunque el servidor aún no la haya marcado.
function estadoVigente(cotizacion, hoy = hoyISO()) {
  const puedeExpirar = cotizacion.estado === 'Pendiente' || cotizacion.estado === 'Respondida'
  return puedeExpirar && hoy > cotizacion.fechaExpiracion ? 'Expirada' : cotizacion.estado
}

const total = (items) =>
  items.reduce((suma, item) => {
    const cantidad = Number(item.cantidad)
    return suma + (Number.isFinite(cantidad) && cantidad > 0 ? cantidad * item.precioUnitario : 0)
  }, 0)

function Pantalla({ children, volver = false }) {
  const navigate = useNavigate()

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar showBack={volver} onBack={() => navigate('/cotizaciones')} />

      <Container maxWidth="md" sx={{ py: 3 }}>
        {children}
      </Container>
    </Box>
  )
}

function Lista({ cotizaciones, cargando, error, hoy, onReintentar }) {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <Pantalla>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', mb: 3 }}
      >
        <Typography variant="h5" sx={{ color: 'white' }}>
          Mis cotizaciones
        </Typography>

        <Button variant="contained" onClick={() => navigate('/cotizaciones/nueva')}>
          Solicitar cotización
        </Button>
      </Stack>

      {location.state?.creada && (
        <Alert severity="success" sx={{ mb: 2 }}>
          Solicitud de cotización creada correctamente.
        </Alert>
      )}

      {cargando && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label="Cargando cotizaciones" sx={{ color: 'white' }} />
        </Box>
      )}

      {error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={onReintentar}>
              Reintentar
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {!cargando &&
        !error &&
        cotizaciones.map((c) => {
          const estado = estadoVigente(c, hoy)
          return (
            <Paper key={c.id} sx={{ p: 2, mb: 2 }}>
              <Stack spacing={1}>
                <Typography sx={{ fontWeight: 600 }}>
                  {c.items.map((i) => i.nombre).join(' · ')}
                </Typography>
                <Typography variant="body2">Vendedor: {c.emprendedor}</Typography>
                <Typography variant="body2">Fecha de emisión: {fecha(c.fechaEmision)}</Typography>
                <Typography variant="body2">
                  {estado === 'Pendiente' ? 'El vendedor debe responder antes del' : 'Válida hasta el'}{' '}
                  {fecha(c.fechaExpiracion)}
                </Typography>
                <Typography>
                  {estado === 'Pendiente' ? 'Total estimado' : 'Total'}: {pesos(total(c.items))}
                </Typography>

                <Stack
                  direction="row"
                  spacing={2}
                  sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <Chip label={estado} color={COLORES[estado]} size="small" />
                  <Button variant="contained" onClick={() => navigate(`/cotizaciones/${c.id}`)}>
                    Ver detalle
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          )
        })}

      {!cargando && !error && !cotizaciones.length && (
        <Alert severity="info">Aún no tienes cotizaciones.</Alert>
      )}
    </Pantalla>
  )
}

function Solicitud({ onCrear }) {
  const navigate = useNavigate()
  const [producto, setProducto] = useState(null)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const bloqueo = useRef(false)

  const agregar = () => {
    if (!producto) {
      setError('Selecciona un producto o servicio.')
      return
    }

    setItems((actuales) => {
      if (actuales.some((item) => clave(item) === clave(producto))) {
        return actuales.map((item) =>
          clave(item) === clave(producto)
            ? { ...item, cantidad: String((Number(item.cantidad) || 0) + 1) }
            : item
        )
      }
      return [...actuales, { ...producto, cantidad: '1' }]
    })

    setProducto(null)
    setError('')
  }

  const enviar = async (event) => {
    event.preventDefault()
    if (bloqueo.current) return

    if (!items.length) {
      setError('Agrega al menos un producto o servicio a la solicitud.')
      return
    }
    if (items.some((i) => !Number.isInteger(Number(i.cantidad)) || Number(i.cantidad) < 1)) {
      setError('Las cantidades deben ser números enteros mayores que cero.')
      return
    }

    bloqueo.current = true
    setEnviando(true)

    try {
      // Si había ítems de varios vendedores, la API crea una cotización por cada uno.
      const creadas = await onCrear(items)
      navigate(creadas.length === 1 ? `/cotizaciones/${creadas[0].id}` : '/cotizaciones', {
        replace: true,
        state: { creada: true },
      })
    } catch (err) {
      setError(err.message)
      bloqueo.current = false
      setEnviando(false)
    }
  }

  return (
    <Pantalla volver>
      <Typography variant="h5" sx={{ color: 'white', mb: 3 }}>
        Solicitud de cotización
      </Typography>

      <Paper component="form" noValidate onSubmit={enviar} sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Autocomplete
            options={CATALOGO}
            value={producto}
            getOptionLabel={(p) => p.nombre}
            isOptionEqualToValue={(a, b) => clave(a) === clave(b)}
            onChange={(_, value) => setProducto(value)}
            disabled={enviando}
            noOptionsText="No se encontraron productos o servicios"
            renderInput={(params) => <TextField {...params} label="Buscar producto o servicio" />}
          />

          <Button type="button" variant="outlined" onClick={agregar} disabled={enviando}>
            Agregar
          </Button>

          {items.map((item) => (
            <Box key={clave(item)} sx={{ p: 2, border: '1px solid #ddd', borderRadius: 1 }}>
              <Typography sx={{ mb: 1 }}>{item.nombre}</Typography>

              <Stack direction="row" spacing={1}>
                <TextField
                  label="Cantidad"
                  type="number"
                  size="small"
                  value={item.cantidad}
                  disabled={enviando}
                  slotProps={{
                    htmlInput: { min: 1, step: 1, 'aria-label': `Cantidad de ${item.nombre}` },
                  }}
                  onChange={(event) => {
                    setItems((actuales) =>
                      actuales.map((actual) =>
                        clave(actual) === clave(item)
                          ? { ...actual, cantidad: event.target.value }
                          : actual
                      )
                    )
                  }}
                />

                <Button
                  type="button"
                  color="error"
                  disabled={enviando}
                  onClick={() =>
                    setItems((actuales) => actuales.filter((actual) => clave(actual) !== clave(item)))
                  }
                >
                  Quitar
                </Button>
              </Stack>
            </Box>
          ))}

          <Typography variant="body2">
            El vendedor revisará tu solicitud y te responderá con los precios. El valor final puede
            cambiar.
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          <Button type="submit" variant="contained" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar solicitud de cotización'}
          </Button>
        </Stack>
      </Paper>
    </Pantalla>
  )
}

function DocumentoCotizacion({ cotizacion, estado }) {
  const [errorPdf, setErrorPdf] = useState('')

  const descargar = async () => {
    setErrorPdf('')
    try {
      await descargarArchivo(`/cotizaciones/${cotizacion.id}/pdf`, `cotizacion-${cotizacion.id}.pdf`)
    } catch (err) {
      setErrorPdf(err.message)
    }
  }

  return (
    <Stack spacing={2}>
      <Paper component="article" variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
          Documento de cotización
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          N° {cotizacion.id} · Vendedor: {cotizacion.emprendedor}
        </Typography>

        <Box
          component="dl"
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: 4,
            rowGap: 1.5,
            my: 2,
            '& dt': { fontWeight: 700 },
            '& dd': { m: 0 },
          }}
        >
          <div>
            <dt>Fecha de emisión</dt>
            <dd>{fecha(cotizacion.fechaEmision)}</dd>
          </div>
          <div>
            <dt>{estado === 'Pendiente' ? 'Respuesta del vendedor antes del' : 'Válida hasta'}</dt>
            <dd>{fecha(cotizacion.fechaExpiracion)}</dd>
          </div>
          <div>
            <dt>Estado de la solicitud</dt>
            <dd>
              <Chip label={estado} color={COLORES[estado]} size="small" />
            </dd>
          </div>
        </Box>

        <TableContainer>
          <Table size="small" aria-label="Productos y servicios cotizados">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Producto o servicio</TableCell>
                <TableCell scope="col" align="right">Cantidad</TableCell>
                <TableCell scope="col" align="right">Valor unitario</TableCell>
                <TableCell scope="col" align="right">Subtotal</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {cotizacion.items.map((item) => (
                <TableRow key={clave(item)}>
                  <TableCell component="th" scope="row">{item.nombre}</TableCell>
                  <TableCell align="right">{item.cantidad}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {pesos(item.precioUnitario)}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {pesos(item.precioUnitario * item.cantidad)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Typography sx={{ textAlign: 'right', mt: 2, fontWeight: 700 }}>
          {estado === 'Pendiente' ? 'Total estimado' : 'Total cotizado'}: {pesos(total(cotizacion.items))}
        </Typography>
        {estado === 'Pendiente' && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'right' }}>
            Valor referencial, pendiente de confirmación del vendedor.
          </Typography>
        )}
      </Paper>

      {errorPdf && (
        <Alert severity="warning" onClose={() => setErrorPdf('')}>
          {errorPdf}
        </Alert>
      )}
      <Button type="button" variant="outlined" onClick={descargar} sx={{ alignSelf: 'flex-end' }}>
        Descargar PDF
      </Button>
    </Stack>
  )
}

function DetalleRuta(props) {
  const { id } = useParams()
  return <Detalle key={id} id={id} {...props} />
}

function Detalle({ id, cotizaciones, cargando, error: errorLectura, onAceptar, hoy }) {
  const location = useLocation()
  const cotizacion = cotizaciones.find((c) => String(c.id) === id)
  const estado = cotizacion ? estadoVigente(cotizacion, hoy) : ''

  const [confirmando, setConfirmando] = useState(false)
  const [procesando, setProcesando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  const confirmar = async () => {
    setProcesando(true)
    try {
      await onAceptar(id)
      setMensaje('Cotización aceptada.')
      setError('')
    } catch (err) {
      setError(err.message)
    } finally {
      setProcesando(false)
      setConfirmando(false)
    }
  }

  return (
    <Pantalla volver>
      {cargando ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label="Cargando cotización" sx={{ color: 'white' }} />
        </Box>
      ) : errorLectura ? (
        <Alert severity="error">{errorLectura}</Alert>
      ) : !cotizacion ? (
        <Alert severity="warning">Cotización no encontrada</Alert>
      ) : (
        <Paper sx={{ p: 3 }}>
          <Stack spacing={2}>
            {location.state?.creada && !mensaje && (
              <Alert severity="success">Solicitud de cotización creada correctamente.</Alert>
            )}
            {mensaje && <Alert severity="success">{mensaje}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}

            <DocumentoCotizacion cotizacion={cotizacion} estado={estado} />

            {estado === 'Respondida' && (
              <Button variant="contained" onClick={() => setConfirmando(true)}>
                Aceptar cotización
              </Button>
            )}

            {estado === 'Pendiente' && (
              <Alert severity="info">Esperando la respuesta del vendedor.</Alert>
            )}
            {estado === 'Aceptada' && (
              <Alert severity="success">Aceptaste esta cotización.</Alert>
            )}
            {estado === 'Expirada' && (
              <Alert severity="warning">
                El plazo terminó. Esta cotización queda disponible en el historial.
              </Alert>
            )}
          </Stack>
        </Paper>
      )}

      <Dialog open={confirmando} onClose={() => setConfirmando(false)} aria-labelledby="confirmar-titulo">
        <DialogTitle id="confirmar-titulo">¿Aceptar esta cotización?</DialogTitle>
        <DialogContent>
          <Typography>El cambio quedará registrado y no se podrá deshacer.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmando(false)} disabled={procesando}>
            Volver
          </Button>
          <Button variant="contained" onClick={confirmar} disabled={procesando}>
            {procesando ? 'Aceptando…' : 'Confirmar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Pantalla>
  )
}

export default function CotizacionesPage() {
  const [datos, setDatos] = useState({ cotizaciones: [], cargando: true, error: '' })
  const [hoy, setHoy] = useState(hoyISO)
  const [sinSesion, setSinSesion] = useState(false)

  const cargar = useCallback(async () => {
    setDatos((d) => ({ ...d, cargando: true, error: '' }))
    try {
      const lista = await apiFetch('/cotizaciones')
      setDatos({ cotizaciones: lista.map(aCotizacion), cargando: false, error: '' })
    } catch (err) {
      if (err.codigo === 401) {
        setSinSesion(true)
        return
      }
      const mensaje =
        err.codigo === 403
          ? 'Solo los clientes pueden ver sus cotizaciones.'
          : err.message || 'No se pudieron cargar tus cotizaciones.'
      setDatos((d) => ({ ...d, cargando: false, error: mensaje }))
    }
  }, [])

  useEffect(() => {
    cargar()
    const intervalo = window.setInterval(() => setHoy(hoyISO()), 60_000)
    return () => window.clearInterval(intervalo)
  }, [cargar])

  if (sinSesion) return <Navigate to="/login" replace />

  const crear = async (items) => {
    const creadas = await apiFetch('/cotizaciones', {
      method: 'POST',
      body: JSON.stringify({
        items: items.map((i) => ({ tipo: i.tipo, id: i.id, cantidad: Number(i.cantidad) })),
      }),
    })
    const nuevas = creadas.map(aCotizacion)
    setDatos((d) => ({ ...d, cotizaciones: [...nuevas, ...d.cotizaciones] }))
    return nuevas
  }

  const aceptar = async (id) => {
    try {
      const actualizada = await apiFetch(`/cotizaciones/${id}/aceptar`, { method: 'POST' })
      setDatos((d) => ({
        ...d,
        cotizaciones: d.cotizaciones.map((c) => (String(c.id) === String(id) ? aCotizacion(actualizada) : c)),
      }))
    } catch (err) {
      cargar() // por si el estado cambió (por ejemplo, expiró)
      throw err
    }
  }

  return (
    <Routes>
      <Route index element={<Lista {...datos} hoy={hoy} onReintentar={cargar} />} />
      <Route path="nueva" element={<Solicitud onCrear={crear} />} />
      <Route
        path=":id"
        element={
          <DetalleRuta
            cotizaciones={datos.cotizaciones}
            cargando={datos.cargando}
            error={datos.error}
            onAceptar={aceptar}
            hoy={hoy}
          />
        }
      />
      <Route path="*" element={<Navigate to="/cotizaciones" replace />} />
    </Routes>
  )
}