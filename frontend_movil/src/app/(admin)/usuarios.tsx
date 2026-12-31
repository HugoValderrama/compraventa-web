import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { HojaInferior } from '@/components/base';
import { aviso, Btn, C, Campo, s, Selector, Tarj } from '@/components/lg';
import { colores } from '@/constants/tema';
import { USAR_API } from '@/services/api';
import {
  actualizarUsuario, crearUsuario, eliminarUsuario, listarUsuarios,
  type RolGestionable, type UsuarioAdmin,
} from '@/services/admin-usuarios';

const vacio = {
  run: '', nombre1: '', nombre2: '', apellido1: '', apellido2: '', fecha: '',
  correo: '', telefono: '', clave: '', confirmarClave: '', rol: 'Cliente' as RolGestionable,
};
const nombreDe = (u: UsuarioAdmin) => `${u.nombre1} ${u.apellido1}`;
const simple = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f.]/g, '').toLowerCase();

const rutValido = (run: string) => {
  const m = /^(\d{7,8})-([\dK])$/.exec(run.replace(/\./g, '').toUpperCase());
  if (!m) return false;
  const suma = [...m[1]].reverse().reduce((a, d, i) => a + Number(d) * ((i % 6) + 2), 0);
  const dv = 11 - (suma % 11);
  return m[2] === (dv === 11 ? '0' : dv === 10 ? 'K' : String(dv));
};

function validar(f: typeof vacio, nuevo: boolean) {
  const letras = /^[\p{L}][\p{L} '-]{1,39}$/u;
  if (nuevo && !rutValido(f.run)) return 'RUN inválido. Usa el formato 12345678-9.';
  if (![f.nombre1, f.apellido1].every((n) => letras.test(n))) return 'Primer nombre y primer apellido: solo letras, mínimo 2.';
  if (![f.nombre2, f.apellido2].every((n) => !n || letras.test(n))) return 'Los nombres solo admiten letras.';
  const fecha = new Date(`${f.fecha}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha) || isNaN(+fecha) || fecha.toISOString().slice(0, 10) !== f.fecha
    || fecha > new Date() || fecha.getUTCFullYear() < 1900) return 'Fecha de nacimiento inválida (AAAA-MM-DD).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.correo)) return 'Correo inválido.';
  if (!(nuevo ? /^\d{8}$/ : /^\+569\d{8}$/).test(f.telefono)) return nuevo ? 'El teléfono debe tener 8 dígitos.' : 'Teléfono: usa el formato +569XXXXXXXX.';
  if (nuevo && f.clave.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (nuevo && f.clave !== f.confirmarClave) return 'Las contraseñas no coinciden.';
  return '';
}

export default function Usuarios() {
  const [datos, setDatos] = useState<UsuarioAdmin[] | null>(USAR_API ? null : []);
  const [error, setError] = useState('');
  const recargar = useCallback(() => {
    if (!USAR_API) return;
    setError('');
    listarUsuarios().then(setDatos).catch((e) => setError(e.message));
  }, []);
  useFocusEffect(recargar);
  const [buscar, setBuscar] = useState('');
  const [rol, setRol] = useState('Todos los roles');
  const [form, setForm] = useState<typeof vacio | null>(null);
  const [editando, setEditando] = useState<UsuarioAdmin | null>(null);
  const [borrar, setBorrar] = useState<UsuarioAdmin | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const lista = (datos ?? []).filter((u) =>
    (rol === 'Todos los roles' || u.roles.includes(rol as RolGestionable)) &&
    simple(`${nombreDe(u)} ${u.correos.join(' ')} ${u.run}`).includes(simple(buscar)));

  const abrir = (u: UsuarioAdmin | null) => {
    setEditando(u);
    setForm(u ? {
      ...vacio, run: u.run, nombre1: u.nombre1, nombre2: u.nombre2 ?? '',
      apellido1: u.apellido1, apellido2: u.apellido2 ?? '', fecha: u.fechaNacimiento,
      correo: u.correos[0] ?? '', telefono: u.telefonos[0] ?? '',
    } : vacio);
  };

  const ejecutar = async (accion: () => Promise<unknown>) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await accion();
      setForm(null);
      setBorrar(null);
      recargar();
    } catch (e) {
      aviso(e);
    } finally {
      setOcupado(false);
    }
  };

  const guardar = () => {
    const limpio = Object.fromEntries(Object.entries(form!).map(([k, v]) =>
      [k, k.toLowerCase().includes('clave') ? v : v.trim()])) as typeof vacio;
    const falla = validar(limpio, !editando);
    if (falla) return aviso(new Error(falla));
    ejecutar(() => {
    const f = limpio;
    const nombres = { nombre1: f.nombre1, nombre2: f.nombre2 || undefined, apellido1: f.apellido1, apellido2: f.apellido2 || undefined };
    return editando
      ? actualizarUsuario(editando.run, {
          ...nombres, fechaNacimiento: f.fecha,
          correos: [f.correo, ...editando.correos.slice(1)],
          telefonos: [f.telefono, ...editando.telefonos.slice(1)],
        })
      : crearUsuario({
          ...nombres, run: f.run, fechanac: f.fecha, correo: f.correo, telefono: f.telefono,
          clave: f.clave, confirmarClave: f.confirmarClave, rol: f.rol,
        });
    });
  };

  const campo = (label: string, k: keyof typeof vacio, extra: object = {}) => (
    <Campo label={label} value={form![k]} onChangeText={(v) => setForm({ ...form!, [k]: v })} {...extra} />
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colores.fondo }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Tarj gap={12}>
        <Campo label="Buscar usuario" placeholder="Nombre, correo o RUN" value={buscar} onChangeText={setBuscar} />
        <Selector label="Rol" valor={rol} opciones={['Todos los roles', 'Cliente', 'Emprendedor']} on={setRol} />
      </Tarj>
      <Btn t="+  Agregar usuario" on={() => abrir(null)} />
      {error ? (
        <Tarj>
          <Text style={{ color: C.rojo }}>{error}</Text>
          <Btn t="Reintentar" tipo="borde" on={recargar} />
        </Tarj>
      ) : datos === null ? <ActivityIndicator color="#fff" /> : lista.length === 0 && (
        <Tarj><Text style={s.detalle}>{USAR_API ? 'No hay usuarios para mostrar.' : 'Activa la API para ver usuarios.'}</Text></Tarj>
      )}
      {lista.map((u) => (
        <Tarj key={u.run}>
          <Text style={s.nombre}>{nombreDe(u)}</Text>
          <Text style={s.detalle}>{u.correos[0] ?? u.run} · {u.roles.join(' y ')}</Text>
          <Text style={{ color: C.texto, fontSize: 13 }}>Registro: {u.fechaRegistro.split('-').reverse().join('-')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn t="Editar" tipo="borde" flex on={() => abrir(u)} />
            <Btn t="Eliminar" tipo="borde" flex on={() => setBorrar(u)} />
          </View>
        </Tarj>
      ))}

      <HojaInferior visible={form !== null} onCerrar={() => setForm(null)}>
        {form && (
          <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: 10 }} keyboardShouldPersistTaps="handled">
            <Text style={s.nombre}>{editando ? 'Editar usuario' : 'Nuevo usuario'}</Text>
            {!editando && campo('RUN', 'run', { placeholder: '12345678-9', autoCapitalize: 'characters' })}
            {campo('Primer nombre', 'nombre1')}
            {campo('Segundo nombre (opcional)', 'nombre2')}
            {campo('Primer apellido', 'apellido1')}
            {campo('Segundo apellido (opcional)', 'apellido2')}
            {campo('Fecha de nacimiento', 'fecha', { placeholder: 'AAAA-MM-DD' })}
            {campo('Correo', 'correo', { keyboardType: 'email-address', autoCapitalize: 'none' })}
            {campo('Teléfono', 'telefono', { keyboardType: 'phone-pad', placeholder: editando ? '+56912345678' : '8 dígitos, sin +56 9' })}
            {!editando && (
              <>
                {campo('Contraseña', 'clave', { secureTextEntry: true })}
                {campo('Confirmar contraseña', 'confirmarClave', { secureTextEntry: true })}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(['Cliente', 'Emprendedor'] as const).map((r) => (
                    <Btn key={r} t={r} flex tipo={form.rol === r ? 'primario' : 'borde'} on={() => setForm({ ...form, rol: r })} />
                  ))}
                </View>
              </>
            )}
            <Btn t={ocupado ? 'Guardando...' : 'Guardar'} on={guardar} />
            <Btn t="Cancelar" tipo="texto" on={() => setForm(null)} />
          </ScrollView>
        )}
      </HojaInferior>

      <HojaInferior visible={borrar !== null} onCerrar={() => setBorrar(null)}>
        <Text style={s.nombre}>¿Eliminar a {borrar && nombreDe(borrar)}?</Text>
        <Text style={s.detalle}>Esta acción no se puede deshacer.</Text>
        <Btn t={ocupado ? 'Eliminando...' : 'Eliminar'} on={() => ejecutar(() => eliminarUsuario(borrar!.run))} />
        <Btn t="Cancelar" tipo="borde" on={() => setBorrar(null)} />
      </HojaInferior>
    </ScrollView>
  );
}
