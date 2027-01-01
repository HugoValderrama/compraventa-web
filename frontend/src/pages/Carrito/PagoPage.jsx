import { Link as RouterLink } from 'react-router-dom'
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material'
import TopNavBar from '../../components/organisms/TopNavBar'

export default function PagoPage() {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#3026A6' }}>
      <TopNavBar title="Mi carrito" />
      <Container component="main" maxWidth="sm" sx={{ py: 4 }}>
        <Paper elevation={0} sx={{ p: 3, borderRadius: 2 }}>
          <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center' }}>
            <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>Compra desde la app</Typography>
            <Typography color="text.secondary">Por ahora los pedidos se hacen solo en la app móvil, con pago en efectivo.</Typography>
            <Button component={RouterLink} to="/catalogo" variant="contained">Volver a la tienda</Button>
          </Stack>
        </Paper>
      </Container>
    </Box>
  )
}
