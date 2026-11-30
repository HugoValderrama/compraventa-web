import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import TopNavBar from '../../components/organisms/TopNavBar'
import { apiFetch, descargarArchivo } from '../../services/api'
import { pesos } from '../../utils/formatos'

const COLORES = {
  Pendiente: 'warning',
  Aprobada: 'success',
  Rechazada: 'error',
}

const ETIQUETAS = {
  Pendiente: 'En revisión',
  Aprobada: 'Aprobada',
  Rechazada: 'Rechazada',
}

// 'aaaa-mm-dd' -> 'dd-mm-aaaa'
function fecha(iso) {
  if (!iso) return ''
  const [anio, mes, dia] = iso.split('-')
  return `${dia}-${mes}-${anio}`
}

function Pantalla({ children, volver = false }) {
  const navigate = useNavigate()

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar showBack={volver} onBack={() => navigate('/devoluciones')} />
      <Container maxWidth="md" sx={{ py: 3 }}>
        {children}
      </Container>
    </Box>
  )
}

function Lista({ devoluciones, cargando, error, onReintentar }) {
  const navigate = useNavigate()

  return (
    <Pantalla>
      <Typography variant="h5" sx={{ color: 'white', mb: 3 }}>
        Mis devoluciones
      </Typography>

      {cargando && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label="Cargando devoluciones" sx={{ color: 'white' }} />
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
        devoluciones.map((d) => (
          <Paper key={d.id} sx={{ p: 2, mb: 2 }}>
            <Stack spacing={1}>
              <Typography sx={{ fontWeight: 600 }}>
                Devolución #{d.id} · {d.productoNombre}
              </Typography>
              <Typography variant="body2">
                Compra #{d.ventaId} · {d.cantidad} {d.cantidad === 1 ? 'unidad' : 'unidades'} ·{' '}
                {fecha(d.fecha)}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                Motivo: {d.motivo}
              </Typography>

              <Stack
                direction="row"
                spacing={2}
                sx={{ justifyContent: 'space-between', alignItems: 'center' }}
              >
                <Chip label={ETIQUETAS[d.estado] ?? d.estado} color={COLORES[d.estado]} size="small" />
                <Button variant="contained" onClick={() => navigate(`/devoluciones/${d.id}`)}>
                  Ver detalle
                </Button>
              </Stack>
            </Stack>
          </Paper>
        ))}

      {!cargando && !error && !devoluciones.length && (
        <Alert severity="info">
          Aún no tienes devoluciones. Puedes pedirlas desde el detalle de una compra entregada.
        </Alert>
      )}
    </Pantalla>
  )
}

function DetalleRuta(props) {
  const { id } = useParams()
  return <Detalle key={id} id={id} {...props} />
}

function Detalle({ id, devoluciones, cargando, error: errorLectura }) {
  const devolucion = devoluciones.find((d) => String(d.id) === id)
  const [errorPdf, setErrorPdf] = useState('')

  const descargar = async () => {
    setErrorPdf('')
    try {
      await descargarArchivo(`/devoluciones/${id}/pdf`, `devolucion-${id}.pdf`)
    } catch (err) {
      setErrorPdf(err.message)
    }
  }

  return (
    <Pantalla volver>
      {cargando ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress aria-label="Cargando devolución" sx={{ color: 'white' }} />
        </Box>
      ) : errorLectura ? (
        <Alert severity="error">{errorLectura}</Alert>
      ) : !devolucion ? (
        <Alert severity="warning">Devolución no encontrada</Alert>
      ) : (
        <Paper sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Stack
              direction="row"
              spacing={2}
              sx={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              <Typography variant="h6">Devolución #{devolucion.id}</Typography>
              <Chip
                label={ETIQUETAS[devolucion.estado] ?? devolucion.estado}
                color={COLORES[devolucion.estado]}
                size="small"
              />
            </Stack>

            <Box>
              <Typography variant="caption" color="text.secondary">Producto</Typography>
              <Typography>{devolucion.productoNombre}</Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Compra</Typography>
              <Typography>
                #{devolucion.ventaId} · solicitada el {fecha(devolucion.fecha)}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Cantidad</Typography>
              <Typography>{devolucion.cantidad}</Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">Motivo</Typography>
              <Typography sx={{ overflowWrap: 'anywhere' }}>{devolucion.motivo}</Typography>
            </Box>

            {devolucion.estado === 'Pendiente' && (
              <Alert severity="info">
                Tu solicitud está en revisión. Si se aprueba, el reembolso estimado es de{' '}
                {pesos(devolucion.montoReembolso)}.
              </Alert>
            )}
            {devolucion.estado === 'Aprobada' && (
              <Alert severity="success">
                Devolución aprobada. Reembolso: {pesos(devolucion.montoReembolso)}.
              </Alert>
            )}
            {devolucion.estado === 'Rechazada' && (
              <Alert severity="warning">Esta devolución fue rechazada. No hay reembolso.</Alert>
            )}

            {errorPdf && (
              <Alert severity="warning" onClose={() => setErrorPdf('')}>
                {errorPdf}
              </Alert>
            )}
            <Button variant="outlined" onClick={descargar} sx={{ alignSelf: 'flex-end' }}>
              Descargar comprobante PDF
            </Button>
          </Stack>
        </Paper>
      )}
    </Pantalla>
  )
}

export default function DevolucionesPage() {
  const [datos, setDatos] = useState({ devoluciones: [], cargando: true, error: '' })
  const [sinSesion, setSinSesion] = useState(false)

  const cargar = useCallback(async () => {
    setDatos((d) => ({ ...d, cargando: true, error: '' }))
    try {
      const lista = await apiFetch('/devoluciones')
      setDatos({ devoluciones: lista, cargando: false, error: '' })
    } catch (err) {
      if (err.codigo === 401) {
        setSinSesion(true)
        return
      }
      const mensaje =
        err.codigo === 403
          ? 'Solo los clientes pueden ver sus devoluciones.'
          : err.message || 'No se pudieron cargar tus devoluciones.'
      setDatos((d) => ({ ...d, cargando: false, error: mensaje }))
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  if (sinSesion) return <Navigate to="/login" replace />

  return (
    <Routes>
      <Route index element={<Lista {...datos} onReintentar={cargar} />} />
      <Route path=":id" element={<DetalleRuta {...datos} />} />
      <Route path="*" element={<Navigate to="/devoluciones" replace />} />
    </Routes>
  )
}