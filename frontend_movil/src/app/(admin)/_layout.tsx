import { Pestanas } from '@/components/pestanas';

export default function Layout() {
  return (
    <Pestanas
      rol="admin"
      visibles={[
        ['panel', 'Panel', 'speedometer-outline'],
        ['usuarios', 'Usuarios', 'people-outline'],
        ['publicaciones', 'Publicaciones', 'pricetags-outline'],
        ['ventas', 'Ventas', 'cash-outline'],
        ['mas', 'Más', 'menu-outline'],
      ]}
      ocultas={[
        ['categorias', 'Categorías'],
        ['devoluciones', 'Devoluciones'],
        ['moderacion', 'Moderación'],
        ['reportes', 'Reportes'],
      ]}
    />
  );
}
