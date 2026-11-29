using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Catalogo;

internal static class ServiciosConsultas
{
    private static readonly TimeZoneInfo ZonaChile = TimeZoneInfo.FindSystemTimeZoneById(
        OperatingSystem.IsWindows() ? "Pacific SA Standard Time" : "America/Santiago");

    internal static DateOnly HoyEnChile(DateTime ahoraUtc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(ahoraUtc, ZonaChile));

    internal static IQueryable<Servicio> Visibles(AppDbContext db, DateOnly hoy) =>
        db.Servicio.AsNoTracking().Where(s => s.Activo
            && s.Fechainicio <= hoy
            && (s.Fechafin == null || s.Fechafin >= hoy));

    internal static IQueryable<ServicioCatalogoDto> Proyectar(
        IQueryable<Servicio> servicios, DateTime ahoraUtc)
    {
        return servicios.Select(s => new ServicioCatalogoDto
        {
            Id = s.Idbien,
            Nombre = s.Nombre,
            Descripcion = s.Descripcion,
            PrecioBase = s.Precio,
            // Descuenta no tiene columna Activo: la vigencia procede de Oferta.
            Precio = s.Descuenta
                .Where(d => d.Oferta.Fechainicio <= ahoraUtc
                    && d.Oferta.Fechafin > ahoraUtc && d.Precio < s.Precio)
                .Select(d => (int?)d.Precio).Min() ?? s.Precio,
            Calificacion = s.Adquiere.Where(a => a.Evalua != null)
                .Select(a => (decimal?)a.Evalua!.Calificacion.Puntuacion).Average(),
            TotalResenas = s.Adquiere.Count(a => a.Evalua != null),
            EdadMinima = s.Edadminima,
            FechaPublicacion = s.Fechainicio,
            EmprendedorId = s.EmprendedorId,
            TiendaNombre = s.Emprendedor.Empresa != null
                ? s.Emprendedor.Empresa.Razonsocial
                : s.Emprendedor.Usuario.Nombre1 + " " + s.Emprendedor.Usuario.Apellido1,
            Categorias = s.Categoria.OrderBy(c => c.Nombre).ThenBy(c => c.Idcategoria)
                .Select(c => new CategoriaCatalogoDto(c.Idcategoria, c.Nombre)).ToList(),
            Comunas = s.Comuna.OrderBy(c => c.Nombre).ThenBy(c => c.Id)
                .Select(c => new ComunaServicioDto(c.Id, c.Nombre)).ToList(),
        });
    }

    internal static void RedondearCalificacion(ServicioCatalogoDto servicio)
    {
        if (servicio.Calificacion is decimal calificacion)
            servicio.Calificacion = Math.Round(calificacion, 2, MidpointRounding.AwayFromZero);
    }
}
