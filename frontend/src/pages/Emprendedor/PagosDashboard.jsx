import { Paper, Stack, Typography } from '@mui/material'
import { pesos, formatearFecha } from '../../utils/formatos'

export default function PagosDashboard({ porEstado, recientes }) {
  return <Paper sx={{ p: 3 }}>
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">Estado de pago de tus ventas</Typography>
      <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
        {['Pendiente', 'Pagada', 'Cancelada'].map(e => <Typography key={e}>{e}: {porEstado[e] || 0}</Typography>)}
      </Stack>
      <Typography component="h3" variant="subtitle1">Ventas recientes</Typography>
      {recientes.length ? recientes.map(v => <Stack key={v.id} sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 1 }}>
        <Typography>#{v.id} · {v.cliente} · {formatearFecha(v.fecha)}</Typography>
        <Typography>{pesos(v.total)} · {v.estado}</Typography>
      </Stack>) : <Typography>Todavía no tienes ventas.</Typography>}
    </Stack>
  </Paper>
}
