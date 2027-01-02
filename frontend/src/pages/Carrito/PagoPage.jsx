import { useEffect, useRef, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Alert, Box, Button, Container, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import TopNavBar from '../../components/organisms/TopNavBar'
import { apiFetch } from '../../services/api'
import { cargarCatalogo, pesos } from '../Catalogo/catalogo.js'
import { CLAVE_CARRITO, EVENTO_CARRITO, cargarCarrito, resumirCarrito } from './carrito.js'
import { obtenerSeleccionadaId } from './direcciones.js'

export default function PagoPage() {
  const [resumen, setResumen] = useState(() => resumirCarrito(cargarCarrito().items, cargarCatalogo().productos))
  const [direcciones, setDirecciones] = useState([])
  const [direccionId, setDireccionId] = useState('')
  const [error, setError] = useState('')
  const [listo, setListo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const enCurso = useRef(false)
  const conSesion = Boolean(localStorage.getItem('token'))

  useEffect(() => {
    if (!conSesion) return
    apiFetch('/direcciones')
      .then((lista) => {
        setDirecciones(lista)
        const elegida = lista.find((d) => String(d.id) === obtenerSeleccionadaId())
        if (elegida) setDireccionId(String(elegida.id))
      })
      .catch((e) => setError(e.message))
  }, [conSesion])

  const confirmar = async () => {
    if (enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    setError('')
    try {
      // El checkout usa el carrito del servidor: se reemplaza por el de la web
      await apiFetch('/carrito', { method: 'DELETE' })
      for (const linea of resumen.lineas) {
        try {
          await apiFetch('/carrito', {
            method: 'POST',
            body: JSON.stringify({ productoId: Number(linea.id), cantidad: linea.cantidad }),
          })
        } catch (e) {
          throw new Error(`${linea.producto?.nombre ?? 'Producto'}: ${e.message}`)
        }
      }
      const res = await apiFetch('/checkout', {
        method: 'POST',
        body: JSON.stringify({
          pago: { tipo: 'Efectivo', nombre: 'Efectivo' },
          direccionId: direccionId ? Number(direccionId) : null,
        }),
      })
      localStorage.removeItem(CLAVE_CARRITO)
      window.dispatchEvent(new Event(EVENTO_CARRITO))
      setResumen(resumirCarrito([], []))
      setListo(res?.mensaje || 'Pedido registrado.')
    } catch (e) {
      setError(e.message)
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar title="Mi carrito" />
      <Container component="main" maxWidth="sm" sx={{ py: 4 }}>
        <Paper elevation={0} sx={{ p: 3, borderRadius: 2 }}>
          <Stack spacing={2}>
            <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>Pago en efectivo</Typography>
            {error && <Alert severity="error">{error}</Alert>}
            {listo ? <Alert severity="success">{listo}</Alert> : !conSesion ? (
              <Button component={RouterLink} to="/login" variant="contained">Inicia sesión para comprar</Button>
            ) : resumen.lineas.length === 0 ? (
              <Typography>Tu carrito está vacío.</Typography>
            ) : (
              <>
                {resumen.lineas.map((l) => (
                  <Typography key={l.id}>{l.cantidad} × {l.producto?.nombre ?? 'Producto no disponible'}</Typography>
                ))}
                {resumen.subtotal !== null && <Typography sx={{ fontWeight: 700 }}>Productos: {pesos(resumen.subtotal)}</Typography>}
                <TextField select label="Entrega" value={direccionId} onChange={(e) => setDireccionId(e.target.value)}
                  slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
                  <MenuItem value="">Sin despacho</MenuItem>
                  {direcciones.map((d) => (
                    <MenuItem key={d.id} value={String(d.id)}>{d.calle} {d.numero}, {d.comuna}</MenuItem>
                  ))}
                </TextField>
                <Typography color="text.secondary">Con despacho, el costo de envío se suma al total.</Typography>
                <Button variant="contained" disabled={ocupado || !resumen.puedeContinuar} onClick={confirmar}>
                  {ocupado ? 'Enviando...' : 'Confirmar pedido'}
                </Button>
              </>
            )}
            <Button component={RouterLink} to="/catalogo">Volver a la tienda</Button>
          </Stack>
        </Paper>
      </Container>
    </Box>
  )
}
