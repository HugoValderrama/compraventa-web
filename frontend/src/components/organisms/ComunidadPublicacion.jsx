import { useRef, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Alert, Button, CircularProgress, Divider, MenuItem, Pagination, Paper, Rating, Stack, TextField, Typography } from '@mui/material'
import { useAuth } from '../../context/AuthContext'
import { mismoRun, solicitarComunidad, useConsultaComunidad, validarPaginaComunidad } from '../../services/comunidadApi'

const fecha = valor => new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium' }).format(new Date(valor))

export function FormularioTexto({ etiqueta, boton, onEnviar }) {
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState('')
  const ocupado = useRef(false)
  const enviar = async e => {
    e.preventDefault()
    if (ocupado.current) return
    if (!texto.trim() || texto.trim().length > 300) { setError('Escribe entre 1 y 300 caracteres.'); return }
    ocupado.current = true; setEnviando(true); setError(''); setAviso('')
    try { await onEnviar(texto.trim()); setTexto(''); setAviso('Guardado correctamente.') }
    catch (error) { setError(error.message) }
    finally { ocupado.current = false; setEnviando(false) }
  }
  return <Stack component="form" onSubmit={enviar} spacing={1}>
    <TextField label={etiqueta} value={texto} onChange={e => { setTexto(e.target.value); setError('') }}
      multiline minRows={2} fullWidth disabled={enviando} slotProps={{ htmlInput: { maxLength: 300 } }}
      helperText={`${texto.length}/300`} />
    {error && <Alert severity="error">{error}</Alert>}
    {aviso && <Alert severity="success">{aviso}</Alert>}
    <Button type="submit" variant="contained" disabled={enviando || !texto.trim()} sx={{ alignSelf: 'flex-start' }}>{enviando ? 'Guardando…' : boton}</Button>
  </Stack>
}

export function PreguntaApi({ pregunta, puedeResponder, onCambio }) {
  return <Stack spacing={1} component="article" sx={{ overflowWrap: 'anywhere' }}>
    <Typography sx={{ fontWeight: 700, whiteSpace: 'pre-wrap' }}>{pregunta.texto}</Typography>
    <Typography variant="caption" color="text.secondary">{pregunta.autor} · {fecha(pregunta.fecha)}</Typography>
    {pregunta.respuesta ? <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="subtitle2">Respuesta del vendedor</Typography>
      <Typography sx={{ whiteSpace: 'pre-wrap' }}>{pregunta.respuesta.texto}</Typography>
      <Typography variant="caption">{fecha(pregunta.respuesta.fecha)}</Typography>
    </Paper> : puedeResponder ? <FormularioTexto etiqueta="Tu respuesta pública" boton="Publicar respuesta" onEnviar={async texto => {
      await solicitarComunidad(`/preguntas/${pregunta.id}/respuesta`, { method: 'POST', body: { texto } }); onCambio()
    }} /> : <Typography variant="body2" color="text.secondary">Pendiente de respuesta.</Typography>}
  </Stack>
}

function EstadoConsulta({ consulta, children }) {
  if (consulta.cargando) return <CircularProgress size={24} aria-label="Cargando" />
  if (consulta.error) return <Alert severity="error" action={<Button onClick={consulta.recargar}>Reintentar</Button>}>{consulta.error}</Alert>
  try { validarPaginaComunidad(consulta.datos) } catch (e) { return <Alert severity="error">{e.message}</Alert> }
  return children
}

function FormularioResena({ tipo, publicacionId, compras, onCambio }) {
  const [ventaId, setVentaId] = useState(String(compras[0]?.ventaId || ''))
  const [puntuacion, setPuntuacion] = useState(5)
  const [comentario, setComentario] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const ocupado = useRef(false)
  const enviar = async e => {
    e.preventDefault()
    if (ocupado.current) return
    if (!ventaId || !Number.isInteger(puntuacion) || puntuacion < 1 || puntuacion > 5) { setError('Selecciona una compra y una puntuación de 1 a 5.'); return }
    ocupado.current = true; setEnviando(true); setError('')
    try {
      await solicitarComunidad('/resenas', { method: 'POST', body: { tipo, publicacionId, ventaId: Number(ventaId), puntuacion, comentario } })
      setComentario(''); onCambio()
    } catch (e) { setError(e.message) } finally { ocupado.current = false; setEnviando(false) }
  }
  return <Stack component="form" onSubmit={enviar} spacing={2}>
    <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>Escribe tu reseña</Typography>
    <TextField select label="Compra que vas a reseñar" value={ventaId} onChange={e => setVentaId(e.target.value)} disabled={enviando}>
      {compras.map(c => <MenuItem key={c.ventaId} value={String(c.ventaId)}>Compra #{c.ventaId} · {fecha(c.fecha)}</MenuItem>)}
    </TextField>
    <TextField select label="Puntuación" value={puntuacion} onChange={e => setPuntuacion(Number(e.target.value))} disabled={enviando}>
      {[1, 2, 3, 4, 5].map(n => <MenuItem key={n} value={n}>{n} {n === 1 ? 'estrella' : 'estrellas'}</MenuItem>)}
    </TextField>
    <TextField label="Comentario (opcional)" value={comentario} onChange={e => setComentario(e.target.value)} multiline minRows={2}
      disabled={enviando} slotProps={{ htmlInput: { maxLength: 300 } }} helperText={`${comentario.length}/300`} />
    {error && <Alert severity="error">{error}</Alert>}
    <Button type="submit" variant="contained" disabled={enviando}>{enviando ? 'Publicando…' : 'Publicar reseña'}</Button>
  </Stack>
}

export default function ComunidadPublicacion({ tipo, publicacionId, emprendedorId, onResena }) {
  const { usuario } = useAuth()
  const [paginaPreguntas, setPaginaPreguntas] = useState(1)
  const [paginaResenas, setPaginaResenas] = useState(1)
  const preguntas = useConsultaComunidad(`/preguntas?tipo=${tipo}&publicacionId=${publicacionId}&pagina=${paginaPreguntas}`)
  const resenas = useConsultaComunidad(`/resenas?tipo=${tipo}&publicacionId=${publicacionId}&pagina=${paginaResenas}`)
  const propietario = mismoRun(usuario?.id, emprendedorId)
  return <>
    <Paper component="section" elevation={0} sx={{ p: 3 }}>
      <Stack spacing={3}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700 }}>Preguntas y respuestas</Typography>
        {usuario && !propietario ? <FormularioTexto etiqueta="Haz una pregunta al vendedor" boton="Enviar pregunta" onEnviar={async texto => {
          await solicitarComunidad('/preguntas', { method: 'POST', body: { tipo, publicacionId, texto } })
          setPaginaPreguntas(1); preguntas.recargar()
        }} /> : !usuario ? <Alert severity="info" action={<Button component={RouterLink} to="/login">Iniciar sesión</Button>}>Inicia sesión para preguntar.</Alert> : null}
        <EstadoConsulta consulta={preguntas}>
          <Stack spacing={2} divider={<Divider />}>
            {preguntas.datos?.items.map(p => <PreguntaApi key={p.id} pregunta={p} puedeResponder={propietario} onCambio={preguntas.recargar} />)}
            {preguntas.datos?.total === 0 && <Typography>Todavía no hay preguntas.</Typography>}
          </Stack>
        </EstadoConsulta>
        {(preguntas.datos?.totalPaginas || 0) > 1 && <Pagination aria-label="Páginas de preguntas" count={preguntas.datos.totalPaginas} page={paginaPreguntas} onChange={(_, n) => setPaginaPreguntas(n)} />}
      </Stack>
    </Paper>
    <Paper component="section" elevation={0} sx={{ p: 3 }}>
      <Stack spacing={3}>
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700 }}>Reseñas</Typography>
        <EstadoConsulta consulta={resenas}>
          <Stack spacing={2} divider={<Divider />}>
            {resenas.datos?.promedio != null && <Stack direction="row" spacing={1}><Rating readOnly value={resenas.datos.promedio} precision={0.5} /><Typography>{resenas.datos.promedio} / 5 · {resenas.datos.total} reseñas</Typography></Stack>}
            {resenas.datos?.items.map(r => <Stack key={r.id} spacing={1} sx={{ overflowWrap: 'anywhere' }}>
              <Rating readOnly value={r.puntuacion} /><Typography variant="caption">{r.autor} · {fecha(r.fecha)}</Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>{r.comentario || 'Sin comentario.'}</Typography>
            </Stack>)}
            {resenas.datos?.total === 0 && <Typography>Todavía no hay reseñas.</Typography>}
            {usuario && resenas.datos?.comprasElegibles?.length > 0 ? <FormularioResena key={resenas.datos.comprasElegibles.map(c => c.ventaId).join(',')}
              tipo={tipo} publicacionId={publicacionId} compras={resenas.datos.comprasElegibles} onCambio={() => { resenas.recargar(); onResena?.() }} />
              : <Typography variant="body2" color="text.secondary">Puedes escribir una reseña por publicación y compra pagada. Las compras que ya reseñaste no aparecen en el formulario.</Typography>}
          </Stack>
        </EstadoConsulta>
        {(resenas.datos?.totalPaginas || 0) > 1 && <Pagination aria-label="Páginas de reseñas" count={resenas.datos.totalPaginas} page={paginaResenas} onChange={(_, n) => setPaginaResenas(n)} />}
      </Stack>
    </Paper>
  </>
}
