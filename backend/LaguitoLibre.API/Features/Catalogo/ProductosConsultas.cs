using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Catalogo;

// Reglas compartidas por el listado y el detalle público.
internal static class ProductosConsultas
{
    private static readonly TimeZoneInfo ZonaChile = TimeZoneInfo.FindSystemTimeZoneById(
        OperatingSystem.IsWindows() ? "Pacific SA Standard Time" : "America/Santiago");

    internal static DateOnly HoyEnChile(DateTime ahoraUtc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(ahoraUtc, ZonaChile));

    internal static IQueryable<Producto> Visibles(AppDbContext db, DateOnly hoy) =>
        db.Producto.AsNoTracking().Where(p => p.Activo
            && p.Fechainicio <= hoy
            && (p.Fechafin == null || p.Fechafin >= hoy));

    internal static IQueryable<ProductoCatalogoDto> Proyectar(
        IQueryable<Producto> productos, DateTime ahoraUtc)
    {
        return productos.Select(p => new ProductoCatalogoDto
        {
            Id = p.Idbien,
            Nombre = p.Nombre,
            Descripcion = p.Descripcion,
            PrecioBase = p.Precio,
            // Entre las rebajas activas y vigentes, se muestra el menor precio
            // que realmente sea inferior al precio base. Una oferta expirada no aplica.
            Precio = p.Rebaja
                .Where(r => r.Activo && r.Oferta.Fechainicio <= ahoraUtc
                    && r.Oferta.Fechafin > ahoraUtc && r.Precio < p.Precio)
                .Select(r => (int?)r.Precio).Min() ?? p.Precio,
            Calificacion = p.Produce.Select(r => (decimal?)r.Calificacion.Puntuacion).Average(),
            TotalResenas = p.Produce.Count(),
            EdadMinima = p.Edadminima,
            TieneVariantes = p.Varianteproducto.Any(),
            StockDisponible = p.Contiene.Select(c => (long?)c.Stock).Sum() ?? 0L,
            FechaPublicacion = p.Fechainicio,
            EmprendedorId = p.EmprendedorId,
            TiendaNombre = p.Emprendedor.Empresa != null
                ? p.Emprendedor.Empresa.Razonsocial
                : p.Emprendedor.Usuario.Nombre1 + " " + p.Emprendedor.Usuario.Apellido1,
            Categorias = p.Categoria.OrderBy(c => c.Nombre).ThenBy(c => c.Idcategoria)
                .Select(c => new CategoriaCatalogoDto(c.Idcategoria, c.Nombre)).ToList(),
        });
    }

    internal static void RedondearCalificacion(ProductoCatalogoDto producto)
    {
        if (producto.Calificacion is decimal calificacion)
            producto.Calificacion = Math.Round(calificacion, 2, MidpointRounding.AwayFromZero);
    }
}
