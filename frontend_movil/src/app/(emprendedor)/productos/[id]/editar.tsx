import { useLocalSearchParams } from 'expo-router';
import { FormProducto } from '@/components/form-producto';

export default function Editar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <FormProducto id={id} />;
}
