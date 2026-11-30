import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { apiFetch } from '../../services/api'

// ventaId y productoId deben ser los de la base de datos (IDVenta e IDBien).
export default function SolicitarDevolucionDialog({
  open,
  onClose,
  ventaId,
  productoId,
  productoNombre,
  cantidadMaxima,
  onCreada,
}) {
  const [cantidad, setCantidad] = useState('1')
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const cerrar = () => {
    if (!enviando) onClose()
  }

  const enviar = async (event) => {
    event.preventDefault()
    if (enviando) return

    const n = Number(cantidad)
    if (!Number.isInteger(n) || n < 1 || n > cantidadMaxima) {
      setError(`La cantidad debe ser un número entero entre 1 y ${cantidadMaxima}.`)
      return
    }
    if (!motivo.trim()) {
      setError('Indica el motivo de la devolución.')
      return
    }

    setEnviando(true)
    setError('')
    try {
      const creada = await apiFetch('/devoluciones', {
        method: 'POST',
        body: JSON.stringify({
          ventaId: Number(ventaId),
          productoId: Number(productoId),
          cantidad: n,
          motivo: motivo.trim(),
        }),
      })
      onCreada(creada)
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  return (
    <Dialog open={open} onClose={cerrar} fullWidth maxWidth="xs" aria-labelledby="titulo-devolucion">
      <form onSubmit={enviar} noValidate>
        <DialogTitle id="titulo-devolucion">Pedir devolución</DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Typography sx={{ fontWeight: 600 }}>{productoNombre}</Typography>

            <TextField
              label="Cantidad a devolver"
              type="number"
              value={cantidad}
              disabled={enviando}
              onChange={(e) => {
                setCantidad(e.target.value)
                setError('')
              }}
              slotProps={{ htmlInput: { min: 1, max: cantidadMaxima, step: 1 } }}
              helperText={`Máximo ${cantidadMaxima}`}
            />

            <TextField
              label="Motivo"
              multiline
              minRows={3}
              value={motivo}
              disabled={enviando}
              onChange={(e) => {
                setMotivo(e.target.value)
                setError('')
              }}
              slotProps={{ htmlInput: { maxLength: 150 } }}
              helperText={`${motivo.length}/150`}
            />

            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar solicitud'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}