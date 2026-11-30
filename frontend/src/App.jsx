import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";

import LoginScreen from "./pages/Login/LoginScreen";
import RegistroScreen from "./pages/Registro/RegistroScreen";
import ProfileClient from "./pages/Profiles/ProfileClient";
import ProfileE from "./pages/Profiles/ProfileE";
import DashboardPage from "./pages/Emprendedor/DashboardPage.jsx";
import DashboardAdmin from "./pages/DashboardAdmin/DashboardAdmin.jsx";
import ProductosPage from "./pages/Productos/ProductosPage.jsx";
import ServiciosPage from "./pages/Servicios/ServiciosPage.jsx";
import OfertasPage from "./pages/Ofertas/OfertasPage.jsx";

import ReportesPage from "./pages/MisReportes/Reportespage.jsx";
import PanelModeracion from "./pages/PanelMensajeriaModeracion/PanelModeracion.jsx";
import MisResenas from "./pages/MisReseñas/Misreseñas.jsx";
import GestionUsuarios from "./pages/Administrador/GestionUsuarios.jsx"; 

import CotizacionesPage from "./pages/cotizacion.jsx";
import CotizacionesRecibidasPage from "./pages/CotizacionesRecibidas/CotizacionesRecibidasPage.jsx";
import PedidosPage from "./pages/Pedidos/PedidosPage.jsx";
import ComprasPage from "./pages/Compras/ComprasPage.jsx";
import HomePage from "./pages/Home/HomePage.jsx";
import CatalogoGeneralPage from "./pages/Catalogo/CatalogoGeneralPage.jsx";
import CatalogoServiciosPage from "./pages/Catalogo/CatalogoServiciosPage.jsx";
import DetalleServicioPage from "./pages/Catalogo/DetalleServicioPage.jsx";
import TiendaPublicaPage from "./pages/TiendaPublica/TiendaPublicaPage.jsx";
import DetalleProductoPage from "./pages/Catalogo/DetalleProductoPage.jsx";

import DevolucionesPage from "./pages/Devoluciones/DevolucionesPage.jsx";
import ListaDeseosPage from "./pages/ListaDeseos/ListaDeseosPage.jsx";
import CarritoPage from "./pages/Carrito/CarritoPage.jsx";
import DireccionEnvioPage from "./pages/Carrito/DireccionEnvioPage.jsx";
import PagoPage from "./pages/Carrito/PagoPage.jsx";
import ConfirmacionPage from "./pages/Carrito/ConfirmacionPage.jsx";
import MensajeriaPage from "./pages/Mensajeria/MensajeriaPage.jsx";

import MisPreguntasPage, {
  PreguntasRecibidasPage,
} from "./pages/MisPreguntas/MisPreguntasPage.jsx";

import InventarioPage from "./pages/Inventario/InventarioPage.jsx";
import GestionVentasPedidos from "./pages/GestionVentasPedidos/GestionVentasPedidos.jsx";
import GestionDevolucionesReembolsos from "./pages/GestionDevolucionesReembolsos/GestionDevolucionesReembolsos.jsx";
import GestionPublicacionesPage from "./pages/GestionPublicaciones/GestionPublicacionesPage.jsx";
import CalificacionesPage from "./pages/Calificaciones/CalificacionesPage.jsx";


import CategoriasPage from "./pages/Categorias/CategoriasPage";
import RecuperarPassword from "./pages/RecuperarPassword/RecuperarPassword";

import { AuthProvider } from "./context/AuthContext";
import { NavbarDataProvider } from "./context/NavbarDataContext";
import { TituloPantallaProvider } from "./context/TituloPantallaContext";

import RutaPorRol from "./routes/RutaPorRol";
import SelectorRolDev from "./components/dev/SelectorRolDev";
import PerfilEmprendedor from "./pages/PerfilEmprendedor/PerfilEmprendedor";
import MisDireccionesPage from "./pages/MisDirecciones/MisDireccionesPage";

import { TiendasQueSigoPage, AyudaPage } from "./pages/Home/AccesosInicio.jsx";

function Inicio() {
  const { modo } = useAuth();
  if (modo === "administrador") return <Navigate to="/admin" replace />;
  return <HomePage />;
}

// Atajos para proteger rutas por rol.

const cliente = (el) => (
  <RutaPorRol rol="cliente">{el}</RutaPorRol>
);

const emprendedor = (el) => (
  <RutaPorRol rol="emprendedor">{el}</RutaPorRol>
);

const administrador = (el) => (
  <RutaPorRol rol="administrador">{el}</RutaPorRol>
);

function MensajeriaPorRol() {
  const { modo } = useAuth();

  if (modo === 'administrador') {
    return <Navigate to="/admin" replace />;
  }

  const rol = modo === 'emprendedor' ? 'emprendedor' : 'cliente';

  return (
    <RutaPorRol rol={rol}>
      <MensajeriaPage />
    </RutaPorRol>
  );
}

function App() {
  return (
    <AuthProvider>
      <NavbarDataProvider>
        <TituloPantallaProvider>
          <div className="App">
            <Routes>
              {/* Inicio principal */}
              <Route path="/" element={<Inicio />} />

              <Route path="/" element={<HomePage />} />

              {/* Inicio de sesión y registro */}
              <Route path="/login" element={<LoginScreen />} />
              <Route path="/registro" element={<RegistroScreen />} />
              <Route
                path="/recuperar-password"
                element={<RecuperarPassword />}
              />

              {/* Perfiles */}
              <Route
                path="/perfil"
                element={cliente(<ProfileClient />)}
              />
              <Route
                path="/perfilE"
                element={emprendedor(<ProfileE />)}
              />

              {/* Modo cliente */}
              <Route
                path="/lista-deseos"
                element={cliente(<ListaDeseosPage />)}
              />
              <Route
                path="/carrito"
                element={cliente(<CarritoPage />)}
              />
              <Route
                path="/carrito/confirmacion/:id"
                element={cliente(<ConfirmacionPage />)}
              />
              <Route
                path="/carrito/pago"
                element={cliente(<PagoPage />)}
              />
              <Route
                path="/carrito/direccion"
                element={cliente(<DireccionEnvioPage />)}
              />
              <Route
                path="/cotizaciones/*"
                element={cliente(<CotizacionesPage />)}
              />
              <Route
                path="/compras/*"
                element={cliente(<ComprasPage />)}
              />
              <Route
                path="/mis-preguntas"
                element={cliente(<MisPreguntasPage />)}
              />
              <Route
                path="/devoluciones/*"
                element={cliente(<DevolucionesPage />)}
              />
              <Route
                path="/mis-preguntas/:id"
                element={cliente(<MisPreguntasPage />)}
              />
              {/* Modo administrador */}
              
              <Route path="/admin" element={administrador(<DashboardAdmin />)} />

              <Route path="/reportes" element={administrador(<ReportesPage />)} />

              <Route path="/panel-moderacion" element={administrador(<PanelModeracion />)} />
              
              <Route path="/resenas" element={cliente(<MisResenas />)} />
              {/* Modo emprendedor */}
              <Route path="/resenas" element={emprendedor(<MisResenas />)} />
              
              {/* Modo emprendedor */}
              <Route path="/emprendedor" element={emprendedor(<DashboardPage />)} />

              <Route
                path="/inventario"
                element={emprendedor(<InventarioPage />)}
              />
              <Route
                path="/cotizaciones-recibidas/*"
                element={emprendedor(<CotizacionesRecibidasPage />)}
              />
              <Route
                path="/pedidos/*"
                element={emprendedor(<PedidosPage />)}
              />
              <Route
                path="/ofertas"
                element={emprendedor(<OfertasPage />)}
              />
              <Route
                path="/preguntas-recibidas"
                element={emprendedor(<PreguntasRecibidasPage />)}
              />
              <Route
                path="/preguntas-recibidas/:id"
                element={emprendedor(<PreguntasRecibidasPage />)}
              />

              <Route path="/preguntas-pendientes" element={<Navigate to="/preguntas-recibidas" replace />} />

              <Route
                path="/calificaciones"
                element={emprendedor(<CalificacionesPage />)}
              />
              {/* Compartidas */}

              <Route path="/tiendas/:emprendedorId" element={<TiendaPublicaPage />} />
              <Route path="/catalogo" element={<CatalogoGeneralPage />} />
              <Route path="/catalogo/servicios" element={<CatalogoServiciosPage />} />
              <Route path="/catalogo/servicios/:id" element={<DetalleServicioPage />} />
              <Route path="/catalogo/:id" element={<DetalleProductoPage />} />
              <Route path="/categorias" element={<CategoriasPage />} />
              <Route
                path="/gestion-ventas-pedidos"
                element={<GestionVentasPedidos />}
              />
              <Route
                path="/gestion-devoluciones-reembolsos"
                element={<GestionDevolucionesReembolsos />}
              />
              <Route
                path="/gestion-publicaciones"
                element={<GestionPublicacionesPage />}
              />
              <Route path="/perfil-emprendedor" element={emprendedor(<PerfilEmprendedor />)}/>
              {/* Productos y servicios */}
              <Route path="/productos/*" element={<ProductosPage />} />
              <Route path="/servicios/*" element={<ServiciosPage />} />
               {/* Modo administrador */}
              <Route
                path="/admin/usuarios"
                element={<GestionUsuarios />}
              />
              
              <Route path="/mensajeria" element={<MensajeriaPorRol />} />
              <Route path="/mensajeria/:id" element={<MensajeriaPorRol />} />
              <Route path="/mis-direcciones" element={cliente(<MisDireccionesPage />)}/>
              {/* Ruta desconocida */}
              
              <Route path="/tiendas-que-sigo" element={cliente(<TiendasQueSigoPage />)} />
              <Route path="/ayuda" element={<AyudaPage />} />
              
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>

            <SelectorRolDev />
          </div>
        </TituloPantallaProvider>
      </NavbarDataProvider>
    </AuthProvider>
  );
}

export default App;
