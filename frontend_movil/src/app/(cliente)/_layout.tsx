import { Pestanas } from '@/components/pestanas';

export default function Layout() {
    return (
        <Pestanas
            rol="cliente"
            visibles={[
                ['index', 'Inicio', 'home-outline'],
                ['catalogo', 'Categorías', 'grid-outline'],
                ['carrito', 'Carrito', 'cart-outline'],
                ['mensajeria', 'Mensajes', 'chatbox-outline'],
                ['perfil', 'Perfil', 'person-outline', 'Mi perfil'],
            ]}
            ocultas={[
                ['editar-perfil', 'Editar perfil'],
                ['direcciones', 'Mis direcciones'],
                ['direccion-form', 'Nueva dirección'],
                ['telefonos', 'Teléfonos'],
                ['correos', 'Correos'],
                ['cambiar-contrasena', 'Cambiar contraseña'],
                ['checkout', 'Finalizar compra'],
                ['compras/index', 'Mis compras'],
                ['compras/[id]', 'Detalle de compra'],
                ['compras/[id]/seguimiento', 'Seguimiento'],
                ['cotizaciones/nueva', 'Solicitar cotización'],
                ['cotizaciones/index', 'Mis cotizaciones'],
                ['cotizaciones/[id]', 'Detalle de cotización'],
                ['preguntas', 'Mis preguntas'],
                ['resenas', 'Mis reseñas'],
                ['deseos', 'Lista de deseos'],
                ['notificaciones', 'Notificaciones'],
            ]}
            botones={[
                ['Lista de deseos', 'heart-outline', '/deseos'],
                ['Notificaciones', 'notifications-outline', '/notificaciones'],
            ]}
        />
    );
}
