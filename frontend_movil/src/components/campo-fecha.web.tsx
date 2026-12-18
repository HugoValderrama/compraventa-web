import { Campo } from '@/components/base';
import type { PropsCampoFecha } from '@/components/campo-fecha';

// En el navegador no hay selector nativo: se escribe la fecha como aaaa-mm-dd.
export function CampoFecha({ etiqueta, valor, onCambiar, error }: PropsCampoFecha) {
  return <Campo etiqueta={`${etiqueta} (aaaa-mm-dd)`} value={valor} onChangeText={onCambiar} placeholder="2026-12-24" maxLength={10} error={error} />;
}
