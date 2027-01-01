using System.Security.Claims;
using LaguitoLibre.API.Data;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Comunidad;

internal static class CalificacionesEndpoints
{
    // Solo las calificaciones de las ventas del emprendedor autenticado.
    internal static async Task<IResult> Recibidas(AppDbContext db, ClaimsPrincipal user, CancellationToken ct)
    {
        var run = ComunidadConsultas.Run(user);
        if (run is null || !await db.Emprendedor.AnyAsync(e => e.UsuarioId == run, ct)) return Results.Forbid();

        var productos = await (
            from p in db.Produce.AsNoTracking()
            join b in db.Producto on p.ProductoId equals b.Idbien
            where p.Venta.EmprendedorId == run
            select new { id = p.CalificacionId, autor = p.Venta.Cliente.Usuario.Nombre1,
                puntuacion = p.Calificacion.Puntuacion, comentario = p.Calificacion.Comentario,
                fecha = p.Calificacion.Fecha, publicacion = b.Nombre, ventaId = p.Venta.Idventa }
        ).ToListAsync(ct);

        var servicios = await (
            from p in db.Evalua.AsNoTracking()
            join b in db.Servicio on p.ServicioId equals b.Idbien
            where p.Adquiere.Venta.EmprendedorId == run
            select new { id = p.CalificacionId, autor = p.Adquiere.Venta.Cliente.Usuario.Nombre1,
                puntuacion = p.Calificacion.Puntuacion, comentario = p.Calificacion.Comentario,
                fecha = p.Calificacion.Fecha, publicacion = b.Nombre, ventaId = p.Adquiere.Venta.Idventa }
        ).ToListAsync(ct);

        var todas = productos.Concat(servicios).OrderByDescending(r => r.fecha).ThenByDescending(r => r.id).ToList();
        return Results.Ok(new
        {
            total = todas.Count,
            promedio = todas.Count > 0 ? Math.Round(todas.Average(r => (decimal)r.puntuacion), 1) : (decimal?)null,
            estrellas = new[] { 5, 4, 3, 2, 1 }.Select(n => new { estrellas = n,
                cantidad = todas.Count(r => (int)Math.Round((decimal)r.puntuacion, MidpointRounding.AwayFromZero) == n) }),
            items = todas.Take(50),
        });
    }
}
