using System;
using System.Collections.Generic;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Administrador> Administrador { get; set; }

    public virtual DbSet<Adquiere> Adquiere { get; set; }

    public virtual DbSet<Averigua> Averigua { get; set; }

    public virtual DbSet<Calificacion> Calificacion { get; set; }

    public virtual DbSet<Calificaemprendedor> Calificaemprendedor { get; set; }

    public virtual DbSet<Carrito> Carrito { get; set; }

    public virtual DbSet<Categoria> Categoria { get; set; }

    public virtual DbSet<Cliente> Cliente { get; set; }

    public virtual DbSet<Codigopostal> Codigopostal { get; set; }

    public virtual DbSet<Compra> Compra { get; set; }

    public virtual DbSet<Comuna> Comuna { get; set; }

    public virtual DbSet<Consulta> Consulta { get; set; }

    public virtual DbSet<Contesta> Contesta { get; set; }

    public virtual DbSet<Contiene> Contiene { get; set; }

    public virtual DbSet<Correo> Correo { get; set; }

    public virtual DbSet<Correoempresa> Correoempresa { get; set; }

    public virtual DbSet<Cotiza> Cotiza { get; set; }

    public virtual DbSet<Cotizacion> Cotizacion { get; set; }

    public virtual DbSet<Descuenta> Descuenta { get; set; }

    public virtual DbSet<Despacho> Despacho { get; set; }

    public virtual DbSet<Devolucion> Devolucion { get; set; }

    public virtual DbSet<Devuelve> Devuelve { get; set; }

    public virtual DbSet<Direccion> Direccion { get; set; }

    public virtual DbSet<Emprendedor> Emprendedor { get; set; }

    public virtual DbSet<Empresa> Empresa { get; set; }

    public virtual DbSet<Empresatransporte> Empresatransporte { get; set; }

    public virtual DbSet<Evalua> Evalua { get; set; }

    public virtual DbSet<Inventario> Inventario { get; set; }

    public virtual DbSet<Mensaje> Mensaje { get; set; }

    public virtual DbSet<Metodopago> Metodopago { get; set; }

    public virtual DbSet<Oferta> Oferta { get; set; }

    public virtual DbSet<Pregunta> Pregunta { get; set; }

    public virtual DbSet<Presupuesta> Presupuesta { get; set; }

    public virtual DbSet<Produce> Produce { get; set; }

    public virtual DbSet<Producto> Producto { get; set; }

    public virtual DbSet<Provincia> Provincia { get; set; }

    public virtual DbSet<Rebaja> Rebaja { get; set; }

    public virtual DbSet<Region> Region { get; set; }

    public virtual DbSet<Requiere> Requiere { get; set; }

    public virtual DbSet<Respuesta> Respuesta { get; set; }

    public virtual DbSet<Servicio> Servicio { get; set; }

    public virtual DbSet<Tarjeta> Tarjeta { get; set; }

    public virtual DbSet<Telefono> Telefono { get; set; }

    public virtual DbSet<Telefonoempresa> Telefonoempresa { get; set; }

    public virtual DbSet<Usuario> Usuario { get; set; }

    public virtual DbSet<Varianteproducto> Varianteproducto { get; set; }

    public virtual DbSet<Venta> Venta { get; set; }

    public virtual DbSet<VwAdquiere> VwAdquiere { get; set; }

    public virtual DbSet<VwCompra> VwCompra { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Administrador>(entity =>
        {
            entity.HasKey(e => e.UsuarioId).HasName("administrador_pkey");

            entity.ToTable("administrador");

            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");

            entity.HasOne(d => d.Usuario).WithOne(p => p.Administrador)
                .HasForeignKey<Administrador>(d => d.UsuarioId)
                .HasConstraintName("administrador_usuario_id_fkey");
        });

        modelBuilder.Entity<Adquiere>(entity =>
        {
            entity.HasKey(e => new { e.VentaId, e.ServicioId }).HasName("adquiere_pkey");

            entity.ToTable("adquiere");

            entity.HasIndex(e => e.ServicioId, "idx_adquiere_servicio");

            entity.Property(e => e.VentaId).HasColumnName("venta_id");
            entity.Property(e => e.ServicioId).HasColumnName("servicio_id");
            entity.Property(e => e.Cantidad)
                .HasDefaultValue(1)
                .HasColumnName("cantidad");
            entity.Property(e => e.DireccionId).HasColumnName("direccion_id");
            entity.Property(e => e.Preciounitario).HasColumnName("preciounitario");

            entity.HasOne(d => d.Direccion).WithMany(p => p.Adquiere)
                .HasForeignKey(d => d.DireccionId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("adquiere_direccion_id_fkey");

            entity.HasOne(d => d.Servicio).WithMany(p => p.Adquiere)
                .HasForeignKey(d => d.ServicioId)
                .HasConstraintName("adquiere_servicio_id_fkey");

            entity.HasOne(d => d.Venta).WithMany(p => p.Adquiere)
                .HasForeignKey(d => d.VentaId)
                .HasConstraintName("adquiere_venta_id_fkey");
        });

        modelBuilder.Entity<Averigua>(entity =>
        {
            entity.HasKey(e => e.PreguntaId).HasName("averigua_pkey");

            entity.ToTable("averigua");

            entity.HasIndex(e => e.ServicioId, "idx_averigua_servicio");

            entity.Property(e => e.PreguntaId)
                .ValueGeneratedNever()
                .HasColumnName("pregunta_id");
            entity.Property(e => e.ServicioId).HasColumnName("servicio_id");
            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");

            entity.HasOne(d => d.Pregunta).WithOne(p => p.Averigua)
                .HasForeignKey<Averigua>(d => d.PreguntaId)
                .HasConstraintName("averigua_pregunta_id_fkey");

            entity.HasOne(d => d.Servicio).WithMany(p => p.Averigua)
                .HasForeignKey(d => d.ServicioId)
                .HasConstraintName("averigua_servicio_id_fkey");

            entity.HasOne(d => d.Usuario).WithMany(p => p.Averigua)
                .HasForeignKey(d => d.UsuarioId)
                .HasConstraintName("averigua_usuario_id_fkey");
        });

        modelBuilder.Entity<Calificacion>(entity =>
        {
            entity.HasKey(e => e.Idcalificacion).HasName("calificacion_pkey");

            entity.ToTable("calificacion");

            entity.Property(e => e.Idcalificacion).HasColumnName("idcalificacion");
            entity.Property(e => e.Comentario)
                .HasMaxLength(300)
                .HasColumnName("comentario");
            entity.Property(e => e.Fecha)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("fecha");
            entity.Property(e => e.Puntuacion).HasColumnName("puntuacion");
        });

        modelBuilder.Entity<Calificaemprendedor>(entity =>
        {
            entity.HasKey(e => e.CalificacionId).HasName("calificaemprendedor_pkey");

            entity.ToTable("calificaemprendedor");

            entity.HasIndex(e => e.VentaId, "calificaemprendedor_venta_id_key").IsUnique();

            entity.Property(e => e.CalificacionId)
                .ValueGeneratedNever()
                .HasColumnName("calificacion_id");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");

            entity.HasOne(d => d.Calificacion).WithOne(p => p.Calificaemprendedor)
                .HasForeignKey<Calificaemprendedor>(d => d.CalificacionId)
                .HasConstraintName("calificaemprendedor_calificacion_id_fkey");

            entity.HasOne(d => d.Venta).WithOne(p => p.Calificaemprendedor)
                .HasForeignKey<Calificaemprendedor>(d => d.VentaId)
                .HasConstraintName("calificaemprendedor_venta_id_fkey");
        });

        modelBuilder.Entity<Carrito>(entity =>
        {
            entity.HasKey(e => e.Iditem).HasName("carrito_pkey");

            entity.ToTable("carrito");

            entity.Property(e => e.Iditem).HasColumnName("iditem");
            entity.Property(e => e.Cantidad).HasColumnName("cantidad");
            entity.Property(e => e.ClienteId)
                .HasMaxLength(10)
                .HasColumnName("cliente_id");
            entity.Property(e => e.InventarioId).HasColumnName("inventario_id");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.VarianteId).HasColumnName("variante_id");

            entity.HasOne(d => d.Cliente).WithMany(p => p.Carrito)
                .HasForeignKey(d => d.ClienteId)
                .HasConstraintName("carrito_cliente_id_fkey");

            entity.HasOne(d => d.Inventario).WithMany(p => p.Carrito)
                .HasForeignKey(d => d.InventarioId)
                .HasConstraintName("carrito_inventario_id_fkey");

            entity.HasOne(d => d.Producto).WithMany(p => p.Carrito)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("carrito_producto_id_fkey");

            entity.HasOne(d => d.Variante).WithMany(p => p.Carrito)
                .HasForeignKey(d => d.VarianteId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("carrito_variante_id_fkey");
        });

        modelBuilder.Entity<Categoria>(entity =>
        {
            entity.HasKey(e => e.Idcategoria).HasName("categoria_pkey");

            entity.ToTable("categoria");

            entity.Property(e => e.Idcategoria).HasColumnName("idcategoria");
            entity.Property(e => e.CategoriapadreId).HasColumnName("categoriapadre_id");
            entity.Property(e => e.Nombre)
                .HasMaxLength(60)
                .HasColumnName("nombre");

            entity.HasOne(d => d.Categoriapadre).WithMany(p => p.InverseCategoriapadre)
                .HasForeignKey(d => d.CategoriapadreId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("categoria_categoriapadre_id_fkey");
        });

        modelBuilder.Entity<Cliente>(entity =>
        {
            entity.HasKey(e => e.UsuarioId).HasName("cliente_pkey");

            entity.ToTable("cliente");

            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");
            entity.Property(e => e.Descuento)
                .HasPrecision(3, 2)
                .HasDefaultValue(0m)
                .HasColumnName("descuento");
            entity.Property(e => e.Fechadescuento).HasColumnName("fechadescuento");

            entity.HasOne(d => d.Usuario).WithOne(p => p.Cliente)
                .HasForeignKey<Cliente>(d => d.UsuarioId)
                .HasConstraintName("cliente_usuario_id_fkey");

            entity.HasMany(d => d.Producto).WithMany(p => p.Cliente)
                .UsingEntity<Dictionary<string, object>>(
                    "Desea",
                    r => r.HasOne<Producto>().WithMany()
                        .HasForeignKey("ProductoId")
                        .HasConstraintName("desea_producto_id_fkey"),
                    l => l.HasOne<Cliente>().WithMany()
                        .HasForeignKey("ClienteId")
                        .HasConstraintName("desea_cliente_id_fkey"),
                    j =>
                    {
                        j.HasKey("ClienteId", "ProductoId").HasName("desea_pkey");
                        j.ToTable("desea");
                        j.IndexerProperty<string>("ClienteId")
                            .HasMaxLength(10)
                            .HasColumnName("cliente_id");
                        j.IndexerProperty<int>("ProductoId").HasColumnName("producto_id");
                    });

            entity.HasMany(d => d.Servicio).WithMany(p => p.Cliente)
                .UsingEntity<Dictionary<string, object>>(
                    "Quiere",
                    r => r.HasOne<Servicio>().WithMany()
                        .HasForeignKey("ServicioId")
                        .HasConstraintName("quiere_servicio_id_fkey"),
                    l => l.HasOne<Cliente>().WithMany()
                        .HasForeignKey("ClienteId")
                        .HasConstraintName("quiere_cliente_id_fkey"),
                    j =>
                    {
                        j.HasKey("ClienteId", "ServicioId").HasName("quiere_pkey");
                        j.ToTable("quiere");
                        j.IndexerProperty<string>("ClienteId")
                            .HasMaxLength(10)
                            .HasColumnName("cliente_id");
                        j.IndexerProperty<int>("ServicioId").HasColumnName("servicio_id");
                    });
        });

        modelBuilder.Entity<Codigopostal>(entity =>
        {
            entity.HasKey(e => e.Codigopostal1).HasName("codigopostal_pkey");

            entity.ToTable("codigopostal");

            entity.Property(e => e.Codigopostal1)
                .ValueGeneratedNever()
                .HasColumnName("codigopostal");
            entity.Property(e => e.ComunaId).HasColumnName("comuna_id");

            entity.HasOne(d => d.Comuna).WithMany(p => p.Codigopostal)
                .HasForeignKey(d => d.ComunaId)
                .HasConstraintName("codigopostal_comuna_id_fkey");
        });

        modelBuilder.Entity<Compra>(entity =>
        {
            entity.HasKey(e => e.Idcompra).HasName("compra_pkey");

            entity.ToTable("compra");

            entity.HasIndex(e => e.ProductoId, "idx_compra_producto");

            entity.Property(e => e.Idcompra).HasColumnName("idcompra");
            entity.Property(e => e.Cantidad).HasColumnName("cantidad");
            entity.Property(e => e.Nota)
                .HasMaxLength(150)
                .HasColumnName("nota");
            entity.Property(e => e.Preciounitario).HasColumnName("preciounitario");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.VarianteId).HasColumnName("variante_id");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");

            entity.HasOne(d => d.Producto).WithMany(p => p.Compra)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("compra_producto_id_fkey");

            entity.HasOne(d => d.Variante).WithMany(p => p.Compra)
                .HasForeignKey(d => d.VarianteId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("compra_variante_id_fkey");

            entity.HasOne(d => d.Venta).WithMany(p => p.Compra)
                .HasForeignKey(d => d.VentaId)
                .HasConstraintName("compra_venta_id_fkey");
        });

        modelBuilder.Entity<Comuna>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("comuna_pkey");

            entity.ToTable("comuna");

            entity.Property(e => e.Id)
                .ValueGeneratedNever()
                .HasColumnName("id");
            entity.Property(e => e.IdProvincia).HasColumnName("id_provincia");
            entity.Property(e => e.Nombre)
                .HasMaxLength(100)
                .HasColumnName("nombre");
            entity.Property(e => e.Superficie).HasColumnName("superficie");

            entity.HasOne(d => d.IdProvinciaNavigation).WithMany(p => p.Comuna)
                .HasForeignKey(d => d.IdProvincia)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("comuna_id_provincia_fkey");
        });

        modelBuilder.Entity<Consulta>(entity =>
        {
            entity.HasKey(e => e.PreguntaId).HasName("consulta_pkey");

            entity.ToTable("consulta");

            entity.HasIndex(e => e.ProductoId, "idx_consulta_producto");

            entity.Property(e => e.PreguntaId)
                .ValueGeneratedNever()
                .HasColumnName("pregunta_id");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");

            entity.HasOne(d => d.Pregunta).WithOne(p => p.Consulta)
                .HasForeignKey<Consulta>(d => d.PreguntaId)
                .HasConstraintName("consulta_pregunta_id_fkey");

            entity.HasOne(d => d.Producto).WithMany(p => p.Consulta)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("consulta_producto_id_fkey");

            entity.HasOne(d => d.Usuario).WithMany(p => p.Consulta)
                .HasForeignKey(d => d.UsuarioId)
                .HasConstraintName("consulta_usuario_id_fkey");
        });

        modelBuilder.Entity<Contesta>(entity =>
        {
            entity.HasKey(e => e.RespuestaId).HasName("contesta_pkey");

            entity.ToTable("contesta");

            entity.HasIndex(e => e.PreguntaId, "contesta_pregunta_id_key").IsUnique();

            entity.Property(e => e.RespuestaId)
                .ValueGeneratedNever()
                .HasColumnName("respuesta_id");
            entity.Property(e => e.PreguntaId).HasColumnName("pregunta_id");
            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");

            entity.HasOne(d => d.Pregunta).WithOne(p => p.Contesta)
                .HasForeignKey<Contesta>(d => d.PreguntaId)
                .HasConstraintName("contesta_pregunta_id_fkey");

            entity.HasOne(d => d.Respuesta).WithOne(p => p.Contesta)
                .HasForeignKey<Contesta>(d => d.RespuestaId)
                .HasConstraintName("contesta_respuesta_id_fkey");

            entity.HasOne(d => d.Usuario).WithMany(p => p.Contesta)
                .HasForeignKey(d => d.UsuarioId)
                .HasConstraintName("contesta_usuario_id_fkey");
        });

        modelBuilder.Entity<Contiene>(entity =>
        {
            entity.HasKey(e => e.Idcontiene).HasName("contiene_pkey");

            entity.ToTable("contiene");

            entity.Property(e => e.Idcontiene).HasColumnName("idcontiene");
            entity.Property(e => e.InventarioId).HasColumnName("inventario_id");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.Stock).HasColumnName("stock");
            entity.Property(e => e.VarianteId).HasColumnName("variante_id");

            entity.HasOne(d => d.Inventario).WithMany(p => p.Contiene)
                .HasForeignKey(d => d.InventarioId)
                .HasConstraintName("contiene_inventario_id_fkey");

            entity.HasOne(d => d.Producto).WithMany(p => p.Contiene)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("contiene_producto_id_fkey");

            entity.HasOne(d => d.Variante).WithMany(p => p.Contiene)
                .HasForeignKey(d => d.VarianteId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("contiene_variante_id_fkey");
        });

        modelBuilder.Entity<Correo>(entity =>
        {
            entity.HasKey(e => e.Correo1).HasName("correo_pkey");

            entity.ToTable("correo");

            entity.HasIndex(e => e.UsuarioId, "idx_correo_usuario");

            entity.Property(e => e.Correo1)
                .HasMaxLength(50)
                .HasColumnName("correo");
            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");

            entity.HasOne(d => d.Usuario).WithMany(p => p.Correo)
                .HasForeignKey(d => d.UsuarioId)
                .HasConstraintName("correo_usuario_id_fkey");
        });

        modelBuilder.Entity<Correoempresa>(entity =>
        {
            entity.HasKey(e => e.Correo).HasName("correoempresa_pkey");

            entity.ToTable("correoempresa");

            entity.Property(e => e.Correo)
                .HasMaxLength(50)
                .HasColumnName("correo");
            entity.Property(e => e.EmpresaId)
                .HasMaxLength(10)
                .HasColumnName("empresa_id");

            entity.HasOne(d => d.Empresa).WithMany(p => p.Correoempresa)
                .HasForeignKey(d => d.EmpresaId)
                .HasConstraintName("correoempresa_empresa_id_fkey");
        });

        modelBuilder.Entity<Cotiza>(entity =>
        {
            entity.HasKey(e => new { e.CotizacionId, e.ProductoId }).HasName("cotiza_pkey");

            entity.ToTable("cotiza");

            entity.Property(e => e.CotizacionId).HasColumnName("cotizacion_id");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.Cantidad)
                .HasDefaultValue(1)
                .HasColumnName("cantidad");
            entity.Property(e => e.Preciounitario).HasColumnName("preciounitario");

            entity.HasOne(d => d.Cotizacion).WithMany(p => p.Cotiza)
                .HasForeignKey(d => d.CotizacionId)
                .HasConstraintName("cotiza_cotizacion_id_fkey");

            entity.HasOne(d => d.Producto).WithMany(p => p.Cotiza)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("cotiza_producto_id_fkey");
        });

        modelBuilder.Entity<Cotizacion>(entity =>
        {
            entity.HasKey(e => e.Idcotizacion).HasName("cotizacion_pkey");

            entity.ToTable("cotizacion");

            entity.HasIndex(e => e.ClienteId, "idx_cotizacion_cliente");

            entity.HasIndex(e => e.Estado, "idx_cotizacion_estado");

            entity.Property(e => e.Idcotizacion).HasColumnName("idcotizacion");
            entity.Property(e => e.ClienteId)
                .HasMaxLength(10)
                .HasColumnName("cliente_id");
            entity.Property(e => e.EmprendedorId)
                .HasMaxLength(10)
                .HasColumnName("emprendedor_id");
            entity.Property(e => e.Estado)
                .HasMaxLength(25)
                .HasDefaultValueSql("'Solicitada'::character varying")
                .HasColumnName("estado");
            entity.Property(e => e.Fecha)
                .HasDefaultValueSql("CURRENT_DATE")
                .HasColumnName("fecha");
            entity.Property(e => e.FechaUltimoAjuste).HasColumnName("fecha_ultimo_ajuste");
            entity.Property(e => e.Precio).HasColumnName("precio");
            entity.Property(e => e.Validez).HasColumnName("validez");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");

            entity.HasOne(d => d.Cliente).WithMany(p => p.Cotizacion)
                .HasForeignKey(d => d.ClienteId)
                .HasConstraintName("cotizacion_cliente_id_fkey");

            entity.HasOne(d => d.Emprendedor).WithMany(p => p.Cotizacion)
                .HasForeignKey(d => d.EmprendedorId)
                .HasConstraintName("cotizacion_emprendedor_id_fkey");

            entity.HasOne(d => d.Venta).WithMany(p => p.Cotizacion)
                .HasForeignKey(d => d.VentaId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("cotizacion_venta_id_fkey");
        });

        modelBuilder.Entity<Descuenta>(entity =>
        {
            entity.HasKey(e => new { e.OfertaId, e.ServicioId }).HasName("descuenta_pkey");

            entity.ToTable("descuenta");

            entity.Property(e => e.OfertaId).HasColumnName("oferta_id");
            entity.Property(e => e.ServicioId).HasColumnName("servicio_id");
            entity.Property(e => e.Precio).HasColumnName("precio");

            entity.HasOne(d => d.Oferta).WithMany(p => p.Descuenta)
                .HasForeignKey(d => d.OfertaId)
                .HasConstraintName("descuenta_oferta_id_fkey");

            entity.HasOne(d => d.Servicio).WithMany(p => p.Descuenta)
                .HasForeignKey(d => d.ServicioId)
                .HasConstraintName("descuenta_servicio_id_fkey");
        });

        modelBuilder.Entity<Despacho>(entity =>
        {
            entity.HasKey(e => e.Idseguimiento).HasName("despacho_pkey");

            entity.ToTable("despacho");

            entity.HasIndex(e => e.Estadoenvio, "idx_despacho_estado");

            entity.Property(e => e.Idseguimiento).HasColumnName("idseguimiento");
            entity.Property(e => e.Alto)
                .HasPrecision(8, 2)
                .HasColumnName("alto");
            entity.Property(e => e.Ancho)
                .HasPrecision(8, 2)
                .HasColumnName("ancho");
            entity.Property(e => e.Costoenvioproyectado).HasColumnName("costoenvioproyectado");
            entity.Property(e => e.DireccionId).HasColumnName("direccion_id");
            entity.Property(e => e.EmpresatransporteId)
                .HasMaxLength(10)
                .HasColumnName("empresatransporte_id");
            entity.Property(e => e.Estadoenvio)
                .HasMaxLength(20)
                .HasDefaultValueSql("'En Preparación'::character varying")
                .HasColumnName("estadoenvio");
            entity.Property(e => e.Fechallegada)
                .HasColumnType("timestamp without time zone")
                .HasColumnName("fechallegada");
            entity.Property(e => e.Fechasalida)
                .HasColumnType("timestamp without time zone")
                .HasColumnName("fechasalida");
            entity.Property(e => e.Fondo)
                .HasPrecision(8, 2)
                .HasColumnName("fondo");
            entity.Property(e => e.Peso)
                .HasPrecision(8, 2)
                .HasColumnName("peso");

            entity.HasOne(d => d.Direccion).WithMany(p => p.Despacho)
                .HasForeignKey(d => d.DireccionId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("despacho_direccion_id_fkey");

            entity.HasOne(d => d.Empresatransporte).WithMany(p => p.Despacho)
                .HasForeignKey(d => d.EmpresatransporteId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("despacho_empresatransporte_id_fkey");
        });

        modelBuilder.Entity<Devolucion>(entity =>
        {
            entity.HasKey(e => e.Iddevolucion).HasName("devolucion_pkey");

            entity.ToTable("devolucion");

            entity.Property(e => e.Iddevolucion).HasColumnName("iddevolucion");
            entity.Property(e => e.Cantidad)
                .HasDefaultValue(1)
                .HasColumnName("cantidad");
            entity.Property(e => e.Estado)
                .HasMaxLength(20)
                .HasDefaultValueSql("'Pendiente'::character varying")
                .HasColumnName("estado");
            entity.Property(e => e.Montoreembolso).HasColumnName("montoreembolso");
            entity.Property(e => e.Motivo)
                .HasMaxLength(150)
                .HasColumnName("motivo");
        });

        modelBuilder.Entity<Devuelve>(entity =>
        {
            entity.HasKey(e => new { e.ProductoId, e.DevolucionId }).HasName("devuelve_pkey");

            entity.ToTable("devuelve");

            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.DevolucionId).HasColumnName("devolucion_id");
            entity.Property(e => e.Fecha)
                .HasDefaultValueSql("CURRENT_DATE")
                .HasColumnName("fecha");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");

            entity.HasOne(d => d.Devolucion).WithMany(p => p.Devuelve)
                .HasForeignKey(d => d.DevolucionId)
                .HasConstraintName("devuelve_devolucion_id_fkey");

            entity.HasOne(d => d.Producto).WithMany(p => p.Devuelve)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("devuelve_producto_id_fkey");

            entity.HasOne(d => d.Venta).WithMany(p => p.Devuelve)
                .HasForeignKey(d => d.VentaId)
                .HasConstraintName("devuelve_venta_id_fkey");
        });

        modelBuilder.Entity<Direccion>(entity =>
        {
            entity.HasKey(e => e.Iddireccion).HasName("direccion_pkey");

            entity.ToTable("direccion");

            entity.Property(e => e.Iddireccion).HasColumnName("iddireccion");
            entity.Property(e => e.Calle)
                .HasMaxLength(60)
                .HasColumnName("calle");
            entity.Property(e => e.Codigopostal).HasColumnName("codigopostal");
            entity.Property(e => e.Departamento)
                .HasMaxLength(15)
                .HasColumnName("departamento");
            entity.Property(e => e.Numero).HasColumnName("numero");
            entity.Property(e => e.Pasajesector)
                .HasMaxLength(60)
                .HasColumnName("pasajesector");

            entity.HasOne(d => d.CodigopostalNavigation).WithMany(p => p.Direccion)
                .HasForeignKey(d => d.Codigopostal)
                .HasConstraintName("direccion_codigopostal_fkey");
        });

        modelBuilder.Entity<Emprendedor>(entity =>
        {
            entity.HasKey(e => e.UsuarioId).HasName("emprendedor_pkey");

            entity.ToTable("emprendedor");

            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");
            entity.Property(e => e.EmpresaId)
                .HasMaxLength(10)
                .HasColumnName("empresa_id");

            entity.HasOne(d => d.Empresa).WithMany(p => p.Emprendedor)
                .HasForeignKey(d => d.EmpresaId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("emprendedor_empresa_id_fkey");

            entity.HasOne(d => d.Usuario).WithOne(p => p.Emprendedor)
                .HasForeignKey<Emprendedor>(d => d.UsuarioId)
                .HasConstraintName("emprendedor_usuario_id_fkey");
        });

        modelBuilder.Entity<Empresa>(entity =>
        {
            entity.HasKey(e => e.Rut).HasName("empresa_pkey");

            entity.ToTable("empresa");

            entity.Property(e => e.Rut)
                .HasMaxLength(10)
                .HasColumnName("rut");
            entity.Property(e => e.DireccionlocalId).HasColumnName("direccionlocal_id");
            entity.Property(e => e.Giro)
                .HasMaxLength(50)
                .HasColumnName("giro");
            entity.Property(e => e.Paginaweb)
                .HasMaxLength(100)
                .HasColumnName("paginaweb");
            entity.Property(e => e.Razonsocial)
                .HasMaxLength(50)
                .HasColumnName("razonsocial");

            entity.HasOne(d => d.Direccionlocal).WithMany(p => p.Empresa)
                .HasForeignKey(d => d.DireccionlocalId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("empresa_direccionlocal_id_fkey");
        });

        modelBuilder.Entity<Empresatransporte>(entity =>
        {
            entity.HasKey(e => e.Rut).HasName("empresatransporte_pkey");

            entity.ToTable("empresatransporte");

            entity.Property(e => e.Rut)
                .HasMaxLength(10)
                .HasColumnName("rut");
            entity.Property(e => e.Razonsocial)
                .HasMaxLength(50)
                .HasColumnName("razonsocial");
            entity.Property(e => e.Telefonocontacto).HasColumnName("telefonocontacto");

            entity.HasMany(d => d.Empresa).WithMany(p => p.Empresatransporte)
                .UsingEntity<Dictionary<string, object>>(
                    "Contrata",
                    r => r.HasOne<Empresa>().WithMany()
                        .HasForeignKey("EmpresaId")
                        .HasConstraintName("contrata_empresa_id_fkey"),
                    l => l.HasOne<Empresatransporte>().WithMany()
                        .HasForeignKey("EmpresatransporteId")
                        .HasConstraintName("contrata_empresatransporte_id_fkey"),
                    j =>
                    {
                        j.HasKey("EmpresatransporteId", "EmpresaId").HasName("contrata_pkey");
                        j.ToTable("contrata");
                        j.IndexerProperty<string>("EmpresatransporteId")
                            .HasMaxLength(10)
                            .HasColumnName("empresatransporte_id");
                        j.IndexerProperty<string>("EmpresaId")
                            .HasMaxLength(10)
                            .HasColumnName("empresa_id");
                    });
        });

        modelBuilder.Entity<Evalua>(entity =>
        {
            entity.HasKey(e => e.CalificacionId).HasName("evalua_pkey");

            entity.ToTable("evalua");

            entity.HasIndex(e => new { e.VentaId, e.ServicioId }, "evalua_venta_id_servicio_id_key").IsUnique();

            entity.HasIndex(e => e.ServicioId, "idx_evalua_servicio");

            entity.Property(e => e.CalificacionId)
                .ValueGeneratedNever()
                .HasColumnName("calificacion_id");
            entity.Property(e => e.ServicioId).HasColumnName("servicio_id");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");

            entity.HasOne(d => d.Calificacion).WithOne(p => p.Evalua)
                .HasForeignKey<Evalua>(d => d.CalificacionId)
                .HasConstraintName("evalua_calificacion_id_fkey");

            entity.HasOne(d => d.Adquiere).WithOne(p => p.Evalua)
                .HasForeignKey<Evalua>(d => new { d.VentaId, d.ServicioId })
                .HasConstraintName("evalua_venta_id_servicio_id_fkey");
        });

        modelBuilder.Entity<Inventario>(entity =>
        {
            entity.HasKey(e => e.Idinventario).HasName("inventario_pkey");

            entity.ToTable("inventario");

            entity.Property(e => e.Idinventario).HasColumnName("idinventario");
            entity.Property(e => e.Nombre)
                .HasMaxLength(40)
                .HasColumnName("nombre");
        });

        modelBuilder.Entity<Mensaje>(entity =>
        {
            entity.HasKey(e => e.Idmensaje).HasName("mensaje_pkey");

            entity.ToTable("mensaje");

            entity.Property(e => e.Idmensaje).HasColumnName("idmensaje");
            entity.Property(e => e.Contenido)
                .HasMaxLength(500)
                .HasColumnName("contenido");
            entity.Property(e => e.EmisorId)
                .HasMaxLength(10)
                .HasColumnName("emisor_id");
            entity.Property(e => e.Fechaenvio)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("fechaenvio");
            entity.Property(e => e.Leido).HasColumnName("leido");
            entity.Property(e => e.ReceptorId)
                .HasMaxLength(10)
                .HasColumnName("receptor_id");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");

            entity.HasOne(d => d.Emisor).WithMany(p => p.MensajeEmisor)
                .HasForeignKey(d => d.EmisorId)
                .HasConstraintName("mensaje_emisor_id_fkey");

            entity.HasOne(d => d.Receptor).WithMany(p => p.MensajeReceptor)
                .HasForeignKey(d => d.ReceptorId)
                .HasConstraintName("mensaje_receptor_id_fkey");

            entity.HasOne(d => d.Venta).WithMany(p => p.Mensaje)
                .HasForeignKey(d => d.VentaId)
                .OnDelete(DeleteBehavior.SetNull)
                .HasConstraintName("mensaje_venta_id_fkey");
        });

        modelBuilder.Entity<Metodopago>(entity =>
        {
            entity.HasKey(e => e.Idmetodopago).HasName("metodopago_pkey");

            entity.ToTable("metodopago");

            entity.Property(e => e.Idmetodopago)
                .ValueGeneratedNever()
                .HasColumnName("idmetodopago");
            entity.Property(e => e.BinId)
                .HasMaxLength(6)
                .HasColumnName("bin_id");
            entity.Property(e => e.ClienteId)
                .HasMaxLength(10)
                .HasColumnName("cliente_id");
            entity.Property(e => e.Codtransferencia)
                .HasMaxLength(70)
                .HasColumnName("codtransferencia");
            entity.Property(e => e.Ultimosdigitos)
                .HasMaxLength(4)
                .HasColumnName("ultimosdigitos");

            entity.HasOne(d => d.Bin).WithMany(p => p.Metodopago)
                .HasForeignKey(d => d.BinId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("metodopago_bin_id_fkey");

            entity.HasOne(d => d.Cliente).WithMany(p => p.Metodopago)
                .HasForeignKey(d => d.ClienteId)
                .HasConstraintName("metodopago_cliente_id_fkey");
        });

        modelBuilder.Entity<Oferta>(entity =>
        {
            entity.HasKey(e => e.Idoferta).HasName("oferta_pkey");

            entity.ToTable("oferta");

            entity.HasIndex(e => new { e.Fechainicio, e.Fechafin }, "idx_oferta_fechas");

            entity.Property(e => e.Idoferta).HasColumnName("idoferta");
            entity.Property(e => e.Fechafin).HasColumnName("fechafin");
            entity.Property(e => e.Fechainicio).HasColumnName("fechainicio");
        });

        modelBuilder.Entity<Pregunta>(entity =>
        {
            entity.HasKey(e => e.Idpregunta).HasName("pregunta_pkey");

            entity.ToTable("pregunta");

            entity.Property(e => e.Idpregunta).HasColumnName("idpregunta");
            entity.Property(e => e.Estado).HasColumnName("estado");
            entity.Property(e => e.Fecha)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("fecha");
            entity.Property(e => e.Pregunta1)
                .HasMaxLength(300)
                .HasColumnName("pregunta");
        });

        modelBuilder.Entity<Presupuesta>(entity =>
        {
            entity.HasKey(e => new { e.CotizacionId, e.ServicioId }).HasName("presupuesta_pkey");

            entity.ToTable("presupuesta");

            entity.Property(e => e.CotizacionId).HasColumnName("cotizacion_id");
            entity.Property(e => e.ServicioId).HasColumnName("servicio_id");
            entity.Property(e => e.Cantidad)
                .HasDefaultValue(1)
                .HasColumnName("cantidad");
            entity.Property(e => e.Preciounitario).HasColumnName("preciounitario");

            entity.HasOne(d => d.Cotizacion).WithMany(p => p.Presupuesta)
                .HasForeignKey(d => d.CotizacionId)
                .HasConstraintName("presupuesta_cotizacion_id_fkey");

            entity.HasOne(d => d.Servicio).WithMany(p => p.Presupuesta)
                .HasForeignKey(d => d.ServicioId)
                .HasConstraintName("presupuesta_servicio_id_fkey");
        });

        modelBuilder.Entity<Produce>(entity =>
        {
            entity.HasKey(e => e.CalificacionId).HasName("produce_pkey");

            entity.ToTable("produce");

            entity.HasIndex(e => e.ProductoId, "idx_produce_producto");

            entity.HasIndex(e => new { e.VentaId, e.ProductoId }, "produce_venta_id_producto_id_key").IsUnique();

            entity.Property(e => e.CalificacionId)
                .ValueGeneratedNever()
                .HasColumnName("calificacion_id");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");

            entity.HasOne(d => d.Calificacion).WithOne(p => p.Produce)
                .HasForeignKey<Produce>(d => d.CalificacionId)
                .HasConstraintName("produce_calificacion_id_fkey");

            entity.HasOne(d => d.Producto).WithMany(p => p.Produce)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("produce_producto_id_fkey");

            entity.HasOne(d => d.Venta).WithMany(p => p.Produce)
                .HasForeignKey(d => d.VentaId)
                .HasConstraintName("produce_venta_id_fkey");
        });

        modelBuilder.Entity<Producto>(entity =>
        {
            entity.HasKey(e => e.Idbien).HasName("producto_pkey");

            entity.ToTable("producto");

            entity.HasIndex(e => e.EmprendedorId, "idx_producto_emprendedor");

            entity.HasIndex(e => new { e.Fechainicio, e.Fechafin }, "idx_producto_fechas");

            entity.HasIndex(e => e.Nombre, "idx_producto_nombre");

            entity.Property(e => e.Idbien).HasColumnName("idbien");
            entity.Property(e => e.Activo)
                .HasDefaultValue(true)
                .HasColumnName("activo");
            entity.Property(e => e.Caracteristicas)
                .HasDefaultValueSql("'{}'::jsonb")
                .HasColumnType("jsonb")
                .HasColumnName("caracteristicas");
            entity.Property(e => e.Descripcion)
                .HasMaxLength(500)
                .HasColumnName("descripcion");
            entity.Property(e => e.Edadminima).HasColumnName("edadminima");
            entity.Property(e => e.EmprendedorId)
                .HasMaxLength(10)
                .HasColumnName("emprendedor_id");
            entity.Property(e => e.Fechafin).HasColumnName("fechafin");
            entity.Property(e => e.Fechainicio)
                .HasDefaultValueSql("CURRENT_DATE")
                .HasColumnName("fechainicio");
            entity.Property(e => e.Nombre)
                .HasMaxLength(60)
                .HasColumnName("nombre");
            entity.Property(e => e.Precio).HasColumnName("precio");

            entity.HasOne(d => d.Emprendedor).WithMany(p => p.Producto)
                .HasForeignKey(d => d.EmprendedorId)
                .HasConstraintName("producto_emprendedor_id_fkey");

            entity.HasMany(d => d.Categoria).WithMany(p => p.Producto)
                .UsingEntity<Dictionary<string, object>>(
                    "Pertenece",
                    r => r.HasOne<Categoria>().WithMany()
                        .HasForeignKey("CategoriaId")
                        .HasConstraintName("pertenece_categoria_id_fkey"),
                    l => l.HasOne<Producto>().WithMany()
                        .HasForeignKey("ProductoId")
                        .HasConstraintName("pertenece_producto_id_fkey"),
                    j =>
                    {
                        j.HasKey("ProductoId", "CategoriaId").HasName("pertenece_pkey");
                        j.ToTable("pertenece");
                        j.HasIndex(new[] { "CategoriaId" }, "idx_pertenece_categoria");
                        j.IndexerProperty<int>("ProductoId").HasColumnName("producto_id");
                        j.IndexerProperty<int>("CategoriaId").HasColumnName("categoria_id");
                    });

            entity.HasMany(d => d.ProductoNavigation).WithMany(p => p.Relacionado)
                .UsingEntity<Dictionary<string, object>>(
                    "Productorelacionado",
                    r => r.HasOne<Producto>().WithMany()
                        .HasForeignKey("ProductoId")
                        .HasConstraintName("productorelacionado_producto_id_fkey"),
                    l => l.HasOne<Producto>().WithMany()
                        .HasForeignKey("RelacionadoId")
                        .HasConstraintName("productorelacionado_relacionado_id_fkey"),
                    j =>
                    {
                        j.HasKey("ProductoId", "RelacionadoId").HasName("productorelacionado_pkey");
                        j.ToTable("productorelacionado");
                        j.IndexerProperty<int>("ProductoId").HasColumnName("producto_id");
                        j.IndexerProperty<int>("RelacionadoId").HasColumnName("relacionado_id");
                    });

            entity.HasMany(d => d.Relacionado).WithMany(p => p.ProductoNavigation)
                .UsingEntity<Dictionary<string, object>>(
                    "Productorelacionado",
                    r => r.HasOne<Producto>().WithMany()
                        .HasForeignKey("RelacionadoId")
                        .HasConstraintName("productorelacionado_relacionado_id_fkey"),
                    l => l.HasOne<Producto>().WithMany()
                        .HasForeignKey("ProductoId")
                        .HasConstraintName("productorelacionado_producto_id_fkey"),
                    j =>
                    {
                        j.HasKey("ProductoId", "RelacionadoId").HasName("productorelacionado_pkey");
                        j.ToTable("productorelacionado");
                        j.IndexerProperty<int>("ProductoId").HasColumnName("producto_id");
                        j.IndexerProperty<int>("RelacionadoId").HasColumnName("relacionado_id");
                    });
        });

        modelBuilder.Entity<Provincia>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("provincia_pkey");

            entity.ToTable("provincia");

            entity.Property(e => e.Id)
                .ValueGeneratedNever()
                .HasColumnName("id");
            entity.Property(e => e.IdRegion).HasColumnName("id_region");
            entity.Property(e => e.Nombre)
                .HasMaxLength(100)
                .HasColumnName("nombre");
            entity.Property(e => e.Superficie).HasColumnName("superficie");

            entity.HasOne(d => d.IdRegionNavigation).WithMany(p => p.Provincia)
                .HasForeignKey(d => d.IdRegion)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("provincia_id_region_fkey");
        });

        modelBuilder.Entity<Rebaja>(entity =>
        {
            entity.HasKey(e => new { e.OfertaId, e.ProductoId }).HasName("rebaja_pkey");

            entity.ToTable("rebaja");

            entity.Property(e => e.OfertaId).HasColumnName("oferta_id");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.Activo)
                .HasDefaultValue(true)
                .HasColumnName("activo");
            entity.Property(e => e.Precio).HasColumnName("precio");

            entity.HasOne(d => d.Oferta).WithMany(p => p.Rebaja)
                .HasForeignKey(d => d.OfertaId)
                .HasConstraintName("rebaja_oferta_id_fkey");

            entity.HasOne(d => d.Producto).WithMany(p => p.Rebaja)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("rebaja_producto_id_fkey");
        });

        modelBuilder.Entity<Region>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("region_pkey");

            entity.ToTable("region");

            entity.Property(e => e.Id)
                .ValueGeneratedNever()
                .HasColumnName("id");
            entity.Property(e => e.Nombre)
                .HasMaxLength(100)
                .HasColumnName("nombre");
            entity.Property(e => e.Superficie).HasColumnName("superficie");
        });

        modelBuilder.Entity<Requiere>(entity =>
        {
            entity.HasKey(e => e.VentaId).HasName("requiere_pkey");

            entity.ToTable("requiere");

            entity.HasIndex(e => e.DespachoId, "requiere_despacho_id_key").IsUnique();

            entity.Property(e => e.VentaId)
                .ValueGeneratedNever()
                .HasColumnName("venta_id");
            entity.Property(e => e.DespachoId).HasColumnName("despacho_id");

            entity.HasOne(d => d.Despacho).WithOne(p => p.Requiere)
                .HasForeignKey<Requiere>(d => d.DespachoId)
                .HasConstraintName("requiere_despacho_id_fkey");

            entity.HasOne(d => d.Venta).WithOne(p => p.Requiere)
                .HasForeignKey<Requiere>(d => d.VentaId)
                .HasConstraintName("requiere_venta_id_fkey");
        });

        modelBuilder.Entity<Respuesta>(entity =>
        {
            entity.HasKey(e => e.Idrespuesta).HasName("respuesta_pkey");

            entity.ToTable("respuesta");

            entity.Property(e => e.Idrespuesta).HasColumnName("idrespuesta");
            entity.Property(e => e.Estado)
                .HasDefaultValue(true)
                .HasColumnName("estado");
            entity.Property(e => e.Fecha)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("fecha");
            entity.Property(e => e.Respuesta1)
                .HasMaxLength(300)
                .HasColumnName("respuesta");
        });

        modelBuilder.Entity<Servicio>(entity =>
        {
            entity.HasKey(e => e.Idbien).HasName("servicio_pkey");

            entity.ToTable("servicio");

            entity.HasIndex(e => e.EmprendedorId, "idx_servicio_emprendedor");

            entity.HasIndex(e => new { e.Fechainicio, e.Fechafin }, "idx_servicio_fechas");

            entity.HasIndex(e => e.Nombre, "idx_servicio_nombre");

            entity.Property(e => e.Idbien).HasColumnName("idbien");
            entity.Property(e => e.Activo)
                .HasDefaultValue(true)
                .HasColumnName("activo");
            entity.Property(e => e.Caracteristicas)
                .HasDefaultValueSql("'{}'::jsonb")
                .HasColumnType("jsonb")
                .HasColumnName("caracteristicas");
            entity.Property(e => e.Descripcion)
                .HasMaxLength(500)
                .HasColumnName("descripcion");
            entity.Property(e => e.Edadminima).HasColumnName("edadminima");
            entity.Property(e => e.EmprendedorId)
                .HasMaxLength(10)
                .HasColumnName("emprendedor_id");
            entity.Property(e => e.Fechafin).HasColumnName("fechafin");
            entity.Property(e => e.Fechainicio)
                .HasDefaultValueSql("CURRENT_DATE")
                .HasColumnName("fechainicio");
            entity.Property(e => e.Nombre)
                .HasMaxLength(60)
                .HasColumnName("nombre");
            entity.Property(e => e.Precio).HasColumnName("precio");

            entity.HasOne(d => d.Emprendedor).WithMany(p => p.Servicio)
                .HasForeignKey(d => d.EmprendedorId)
                .HasConstraintName("servicio_emprendedor_id_fkey");

            entity.HasMany(d => d.Categoria).WithMany(p => p.Servicio)
                .UsingEntity<Dictionary<string, object>>(
                    "Corresponde",
                    r => r.HasOne<Categoria>().WithMany()
                        .HasForeignKey("CategoriaId")
                        .HasConstraintName("corresponde_categoria_id_fkey"),
                    l => l.HasOne<Servicio>().WithMany()
                        .HasForeignKey("ServicioId")
                        .HasConstraintName("corresponde_servicio_id_fkey"),
                    j =>
                    {
                        j.HasKey("ServicioId", "CategoriaId").HasName("corresponde_pkey");
                        j.ToTable("corresponde");
                        j.HasIndex(new[] { "CategoriaId" }, "idx_corresponde_categoria");
                        j.IndexerProperty<int>("ServicioId").HasColumnName("servicio_id");
                        j.IndexerProperty<int>("CategoriaId").HasColumnName("categoria_id");
                    });

            entity.HasMany(d => d.Comuna).WithMany(p => p.Servicio)
                .UsingEntity<Dictionary<string, object>>(
                    "Atiende",
                    r => r.HasOne<Comuna>().WithMany()
                        .HasForeignKey("ComunaId")
                        .HasConstraintName("atiende_comuna_id_fkey"),
                    l => l.HasOne<Servicio>().WithMany()
                        .HasForeignKey("ServicioId")
                        .HasConstraintName("atiende_servicio_id_fkey"),
                    j =>
                    {
                        j.HasKey("ServicioId", "ComunaId").HasName("atiende_pkey");
                        j.ToTable("atiende");
                        j.IndexerProperty<int>("ServicioId").HasColumnName("servicio_id");
                        j.IndexerProperty<int>("ComunaId").HasColumnName("comuna_id");
                    });
        });

        modelBuilder.Entity<Tarjeta>(entity =>
        {
            entity.HasKey(e => e.Bin).HasName("tarjeta_pkey");

            entity.ToTable("tarjeta");

            entity.Property(e => e.Bin)
                .HasMaxLength(6)
                .HasColumnName("bin");
            entity.Property(e => e.Emisor)
                .HasMaxLength(100)
                .HasColumnName("emisor");
            entity.Property(e => e.Marca)
                .HasMaxLength(30)
                .HasColumnName("marca");
            entity.Property(e => e.Tipo)
                .HasMaxLength(20)
                .HasColumnName("tipo");
        });

        modelBuilder.Entity<Telefono>(entity =>
        {
            entity.HasKey(e => e.Telefono1).HasName("telefono_pkey");

            entity.ToTable("telefono");

            entity.Property(e => e.Telefono1)
                .ValueGeneratedNever()
                .HasColumnName("telefono");
            entity.Property(e => e.UsuarioId)
                .HasMaxLength(10)
                .HasColumnName("usuario_id");

            entity.HasOne(d => d.Usuario).WithMany(p => p.Telefono)
                .HasForeignKey(d => d.UsuarioId)
                .HasConstraintName("telefono_usuario_id_fkey");
        });

        modelBuilder.Entity<Telefonoempresa>(entity =>
        {
            entity.HasKey(e => e.Telefono).HasName("telefonoempresa_pkey");

            entity.ToTable("telefonoempresa");

            entity.Property(e => e.Telefono)
                .ValueGeneratedNever()
                .HasColumnName("telefono");
            entity.Property(e => e.EmpresaId)
                .HasMaxLength(10)
                .HasColumnName("empresa_id");

            entity.HasOne(d => d.Empresa).WithMany(p => p.Telefonoempresa)
                .HasForeignKey(d => d.EmpresaId)
                .HasConstraintName("telefonoempresa_empresa_id_fkey");
        });

        modelBuilder.Entity<Usuario>(entity =>
        {
            entity.HasKey(e => e.Run).HasName("usuario_pkey");

            entity.ToTable("usuario");

            entity.HasIndex(e => e.Apellido1, "idx_usuario_apellido");

            entity.Property(e => e.Run)
                .HasMaxLength(10)
                .HasColumnName("run");
            entity.Property(e => e.Apellido1)
                .HasMaxLength(20)
                .HasColumnName("apellido1");
            entity.Property(e => e.Apellido2)
                .HasMaxLength(20)
                .HasColumnName("apellido2");
            entity.Property(e => e.Clave)
                .HasMaxLength(100)
                .HasColumnName("clave");
            entity.Property(e => e.Fechanac).HasColumnName("fechanac");
            entity.Property(e => e.Fecharegistro)
                .HasDefaultValueSql("CURRENT_DATE")
                .HasColumnName("fecharegistro");
            entity.Property(e => e.Nombre1)
                .HasMaxLength(20)
                .HasColumnName("nombre1");
            entity.Property(e => e.Nombre2)
                .HasMaxLength(20)
                .HasColumnName("nombre2");

            entity.HasMany(d => d.Direccion).WithMany(p => p.Usuario)
                .UsingEntity<Dictionary<string, object>>(
                    "Posee",
                    r => r.HasOne<Direccion>().WithMany()
                        .HasForeignKey("DireccionId")
                        .HasConstraintName("posee_direccion_id_fkey"),
                    l => l.HasOne<Usuario>().WithMany()
                        .HasForeignKey("UsuarioId")
                        .HasConstraintName("posee_usuario_id_fkey"),
                    j =>
                    {
                        j.HasKey("UsuarioId", "DireccionId").HasName("posee_pkey");
                        j.ToTable("posee");
                        j.IndexerProperty<string>("UsuarioId")
                            .HasMaxLength(10)
                            .HasColumnName("usuario_id");
                        j.IndexerProperty<int>("DireccionId").HasColumnName("direccion_id");
                    });
        });

        modelBuilder.Entity<Varianteproducto>(entity =>
        {
            entity.HasKey(e => e.Idvariante).HasName("varianteproducto_pkey");

            entity.ToTable("varianteproducto");

            entity.HasIndex(e => e.ProductoId, "idx_variante_producto");

            entity.HasIndex(e => e.Sku, "varianteproducto_sku_key").IsUnique();

            entity.Property(e => e.Idvariante).HasColumnName("idvariante");
            entity.Property(e => e.Color)
                .HasMaxLength(30)
                .HasColumnName("color");
            entity.Property(e => e.Material)
                .HasMaxLength(40)
                .HasColumnName("material");
            entity.Property(e => e.Preciovariante).HasColumnName("preciovariante");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.Sku)
                .HasMaxLength(30)
                .HasColumnName("sku");
            entity.Property(e => e.Talla)
                .HasMaxLength(20)
                .HasColumnName("talla");

            entity.HasOne(d => d.Producto).WithMany(p => p.Varianteproducto)
                .HasForeignKey(d => d.ProductoId)
                .HasConstraintName("varianteproducto_producto_id_fkey");
        });

        modelBuilder.Entity<Venta>(entity =>
        {
            entity.HasKey(e => e.Idventa).HasName("venta_pkey");

            entity.ToTable("venta");

            entity.HasIndex(e => e.MetodopagoId, "idx_venta_metodopago");

            entity.Property(e => e.Idventa).HasColumnName("idventa");
            entity.Property(e => e.ClienteId)
                .HasMaxLength(10)
                .HasColumnName("cliente_id");
            entity.Property(e => e.Descripcion)
                .HasMaxLength(200)
                .HasColumnName("descripcion");
            entity.Property(e => e.Descuento).HasColumnName("descuento");
            entity.Property(e => e.EmprendedorId)
                .HasMaxLength(10)
                .HasColumnName("emprendedor_id");
            entity.Property(e => e.Estadopago)
                .HasMaxLength(20)
                .HasDefaultValueSql("'Pendiente'::character varying")
                .HasColumnName("estadopago");
            entity.Property(e => e.Fechaventa)
                .HasDefaultValueSql("CURRENT_TIMESTAMP")
                .HasColumnType("timestamp without time zone")
                .HasColumnName("fechaventa");
            entity.Property(e => e.Iva).HasColumnName("iva");
            entity.Property(e => e.MetodopagoId).HasColumnName("metodopago_id");
            entity.Property(e => e.Totalconiva).HasColumnName("totalconiva");
            entity.Property(e => e.Totalsiniva).HasColumnName("totalsiniva");

            entity.HasOne(d => d.Cliente).WithMany(p => p.Venta)
                .HasForeignKey(d => d.ClienteId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("venta_cliente_id_fkey");

            entity.HasOne(d => d.Emprendedor).WithMany(p => p.Venta)
                .HasForeignKey(d => d.EmprendedorId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("venta_emprendedor_id_fkey");

            entity.HasOne(d => d.Metodopago).WithMany(p => p.Venta)
                .HasForeignKey(d => d.MetodopagoId)
                .OnDelete(DeleteBehavior.Restrict)
                .HasConstraintName("venta_metodopago_id_fkey");
        });

        modelBuilder.Entity<VwAdquiere>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_adquiere");

            entity.Property(e => e.ClienteId)
                .HasMaxLength(10)
                .HasColumnName("cliente_id");
            entity.Property(e => e.Fecha).HasColumnName("fecha");
            entity.Property(e => e.ServicioId).HasColumnName("servicio_id");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");
        });

        modelBuilder.Entity<VwCompra>(entity =>
        {
            entity
                .HasNoKey()
                .ToView("vw_compra");

            entity.Property(e => e.ClienteId)
                .HasMaxLength(10)
                .HasColumnName("cliente_id");
            entity.Property(e => e.Fecha).HasColumnName("fecha");
            entity.Property(e => e.ProductoId).HasColumnName("producto_id");
            entity.Property(e => e.VentaId).HasColumnName("venta_id");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
