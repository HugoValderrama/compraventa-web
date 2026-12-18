import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';

type Navegador = {
  document: { createElement: (t: string) => { href: string; download: string; click: () => void }; body: { appendChild: (n: unknown) => void; removeChild: (n: unknown) => void } };
  URL: { createObjectURL: (b: unknown) => string; revokeObjectURL: (u: string) => void };
  Blob: new (partes: string[], opciones: { type: string }) => unknown;
};

// Guarda un texto como archivo y lo comparte (en el navegador lo descarga).
export async function compartirTexto(nombre: string, contenido: string, mimeType: string, dialogTitle: string) {
  if (Platform.OS === 'web') {
    const w = globalThis as unknown as Navegador;
    const url = w.URL.createObjectURL(new w.Blob([contenido], { type: `${mimeType};charset=utf-8` }));
    const enlace = w.document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    w.document.body.appendChild(enlace);
    enlace.click();
    w.document.body.removeChild(enlace);
    w.URL.revokeObjectURL(url);
    return;
  }
  // Import dinámico: así el módulo nativo no se carga en el navegador.
  const { File, Paths } = await import('expo-file-system');
  const archivo = new File(Paths.cache, nombre);
  if (archivo.exists) archivo.delete();
  archivo.create();
  archivo.write(contenido);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartir no está disponible en este dispositivo.');
  await Sharing.shareAsync(archivo.uri, { mimeType, UTI: 'public.comma-separated-values-text', dialogTitle });
}
