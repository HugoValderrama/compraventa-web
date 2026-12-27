import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Estado, estilos } from '@/components/publicaciones-ui';
import { ServicioFormulario } from '@/components/servicio-formulario';
import { usarDatos } from '@/hooks/usar-datos';

export default function EditarServicio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { datos, error, recargar } = usarDatos<any[]>('/api/me/servicios', true);
  const servicio = datos?.find((s) => String(s.id) === id);
  if (servicio) return <ServicioFormulario key={id} id={id} inicial={servicio} />;
  return (
    <View style={estilos.fondo}>
      <Estado error={error || (datos ? 'No se encontró el servicio.' : '')} recargar={recargar} />
    </View>
  );
}
