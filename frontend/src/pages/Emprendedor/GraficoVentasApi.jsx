import { useState } from 'react'
import { Box, Button, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { pesos, formatearFecha } from '../../utils/formatos'

export default function GraficoVentasApi({ serie, periodo }) {
  const [tabla, setTabla] = useState(false)
  const max = Math.max(0, ...serie.map(p => p.total))
  const ancho = 720 / Math.max(serie.length, 1)
  return <Paper sx={{ p: 3, height: '100%' }}>
    <Typography component="h2" variant="h6">Ventas pagadas del periodo</Typography>
    {!max ? <Typography sx={{ py: 5 }}>Aún no hay ventas en este periodo.</Typography> : <>
      <Box component="svg" viewBox="0 0 760 240" role="img" aria-label={`Ventas por ${periodo === '12m' ? 'mes' : 'día'} en CLP`} sx={{ width: '100%', mt: 2 }}>
        <line x1="20" y1="210" x2="740" y2="210" stroke="#aaa" />
        {serie.map((p, i) => <g key={p.fecha}>
          <rect x={20 + i * ancho + 1} y={210 - p.total / max * 185} width={Math.max(1, ancho - 2)} height={p.total / max * 185} fill="#1976d2"><title>{p.fecha}: {pesos(p.total)}</title></rect>
          {(i === 0 || i === serie.length - 1) && <text x={20 + i * ancho} y="230" fontSize="12" textAnchor={i ? 'end' : 'start'}>{p.fecha}</text>}
        </g>)}
      </Box>
      <Typography variant="caption">Máximo: {pesos(max)} · Pasa el cursor por una barra para ver su valor.</Typography>
    </>}
    <Button onClick={() => setTabla(v => !v)} aria-expanded={tabla}>{tabla ? 'Ocultar datos' : 'Ver datos en tabla'}</Button>
    {tabla && <Box sx={{ maxHeight: 260, overflow: 'auto' }}><Table size="small" aria-label="Datos de ventas pagadas">
      <TableHead><TableRow><TableCell>{periodo === '12m' ? 'Mes' : 'Fecha'}</TableCell><TableCell align="right">Ventas</TableCell></TableRow></TableHead>
      <TableBody>{serie.map(p => <TableRow key={p.fecha}><TableCell>{formatearFecha(p.fecha)}</TableCell><TableCell align="right">{pesos(p.total)}</TableCell></TableRow>)}</TableBody>
    </Table></Box>}
  </Paper>
}
