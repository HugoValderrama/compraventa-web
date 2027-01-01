import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Btn, C, Campo, Pantalla, Tarj } from '@/components/lg';
import { api, USAR_API } from '@/services/api';

const TIPOS = {
  telefonos: { clave: 'telefono', nombre: 'Teléfono', ejemplo: '+56912345678', teclado: 'phone-pad' },
  correos: { clave: 'correo', nombre: 'Correo', ejemplo: 'nombre@correo.cl', teclado: 'email-address' },
} as const;

export function EditarContactos({ tipo }: { tipo: keyof typeof TIPOS }) {
  const t = TIPOS[tipo];
  const [lista, setLista] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useFocusEffect(useCallback(() => {
    let vigente = true;
    setLista(null);
    setError('');
    setListo(false);
    if (!USAR_API) {
      setError('No disponible en modo demo.');
      return;
    }
    api<any>('/api/perfil')
      .then((r) => { if (vigente) setLista((r?.data ?? r)[t.clave]); })
      .catch((e: any) => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
  }, [t]));

  const editar = (nueva: string[]) => {
    setLista(nueva);
    setError('');
    setListo(false);
  };

  const guardar = async () => {
    if (!lista || guardando) return;
    setGuardando(true);
    setError('');
    try {
      const valores = lista.map((v) => v.trim()).filter(Boolean);
      const r = await api<any>(`/api/perfil/${tipo}`, { metodo: 'PUT', cuerpo: { [tipo]: valores } });
      setLista((r?.data ?? r)[t.clave]);
      setListo(true);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pantalla>
      <Tarj gap={12}>
        {lista?.map((valor, i) => (
          <Tarj key={i}>
            <Campo label={`${t.nombre} ${i + 1}`} value={valor} placeholder={t.ejemplo} keyboardType={t.teclado}
              autoCapitalize="none" autoCorrect={false}
              onChangeText={(v) => editar(lista.map((x, j) => (j === i ? v : x)))} />
            {lista.length > 1 ? <Btn tipo="texto" t="Quitar" on={() => editar(lista.filter((_, j) => j !== i))} /> : null}
          </Tarj>
        ))}
        {!lista && !error ? <Text style={{ color: C.gris }}>Cargando…</Text> : null}
        {error ? <Text style={{ color: C.rojo }}>{error}</Text> : null}
        {listo ? <Text style={{ color: C.verde }}>Cambios guardados.</Text> : null}
        {lista ? (
          <>
            <Btn tipo="borde" t={`Agregar ${t.nombre.toLowerCase()}`} on={() => editar([...lista, ''])} />
            <Btn t={guardando ? 'Guardando…' : 'Guardar'} on={guardar} />
          </>
        ) : null}
      </Tarj>
    </Pantalla>
  );
}
