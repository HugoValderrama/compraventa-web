import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ServicioFormulario } from '@/components/servicio-formulario';

export default function NuevoServicio() {
  const [vez, setVez] = useState(0);
  // Deja el formulario limpio al salir de la pantalla.
  useFocusEffect(useCallback(() => () => setVez((n) => n + 1), []));
  return <ServicioFormulario key={vez} />;
}
