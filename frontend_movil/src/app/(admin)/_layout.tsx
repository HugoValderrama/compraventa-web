import { Pestanas } from '@/components/pestanas';

export default function Layout() {
  return (
    <Pestanas
      rol="admin"
      visibles={[
        ['panel', 'Panel', 'speedometer-outline'],
        ['usuarios', 'Usuarios', 'people-outline'],
        ['mas', 'Más', 'menu-outline'],
      ]}
      ocultas={[
        ['publicaciones', 'Publicaciones'],
        ['ventas', 'Ventas'],
        ['categorias', 'Categorías'],
        ['devoluciones', 'Devoluciones'],
        ['moderacion', 'Moderación'],
        ['reportes', 'Reportes'],
      ]}
    />
  );
}
