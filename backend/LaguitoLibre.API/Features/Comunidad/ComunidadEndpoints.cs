using System.Security.Claims;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Features.Catalogo;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Comunidad;

public static class ComunidadEndpoints
{
    public static IEndpointRouteBuilder MapComunidadPublica(this IEndpointRouteBuilder app)
    {
        var rutas = app.MapGroup("").AddEndpointFilter(async (context, next) =>
        {
            context.HttpContext.Response.Headers.CacheControl = "no-store";
            return await next(context);
        });
        rutas.MapGet("/api/home", InicioTiendaEndpoints.Inicio).AllowAnonymous().WithTags("Inicio y tiendas");
        rutas.MapGet("/api/tiendas/{emprendedorId}", InicioTiendaEndpoints.Tienda).AllowAnonymous().WithTags("Inicio y tiendas");
        rutas.MapGet("/api/preguntas", PreguntasEndpoints.Listar).AllowAnonymous().WithTags("Preguntas");
        rutas.MapGet("/api/emprendedor/preguntas", PreguntasEndpoints.Recibidas)
            .RequireAuthorization(p => p.RequireRole("Emprendedor")).WithTags("Preguntas");
        rutas.MapPost("/api/preguntas", PreguntasEndpoints.Crear).RequireAuthorization().WithTags("Preguntas");
        rutas.MapPost("/api/preguntas/{id}/respuesta", PreguntasEndpoints.Responder)
            .RequireAuthorization(p => p.RequireRole("Emprendedor")).WithTags("Preguntas");
        rutas.MapGet("/api/resenas", ResenasEndpoints.Listar).AllowAnonymous().WithTags("Reseñas");
        rutas.MapPost("/api/resenas", ResenasEndpoints.Crear).RequireAuthorization().WithTags("Reseñas");
        rutas.MapGet("/api/resenas/mias", ResenasEndpoints.Mias).RequireAuthorization().WithTags("Reseñas");
        rutas.MapGet("/api/emprendedor/calificaciones", CalificacionesEndpoints.Recibidas).RequireAuthorization().WithTags("Reseñas");
        rutas.MapGet("/api/emprendedor/dashboard", DashboardEndpoints.Obtener)
            .RequireAuthorization(p => p.RequireRole("Emprendedor")).WithTags("Dashboard");
        return app;
    }
}

internal static class ComunidadConsultas
{
    internal static string? Run(ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? user.FindFirstValue("sub") ?? user.FindFirstValue("run");

    internal static IResult Error(string campo, string texto) => Results.ValidationProblem(
        new Dictionary<string, string[]> { [campo] = [texto] });

    internal static IResult NoDisponible() => Results.Problem(statusCode: 404,
        title: "Publicación no disponible.", detail: "No encontramos una publicación disponible con ese identificador.");

    internal static bool TipoValido(string? tipo) => tipo is "producto" or "servicio";

    internal static bool PaginacionValida(int pagina, int tamano) => pagina >= 1 && tamano is >= 1 and <= 100
        && ((long)pagina - 1) * tamano <= int.MaxValue;

    internal static async Task<string?> Propietario(AppDbContext db, string tipo, int id,
        DateOnly hoy, bool soloVisible, CancellationToken ct)
    {
        if (tipo == "producto")
        {
            var q = soloVisible ? ProductosConsultas.Visibles(db, hoy) : db.Producto.AsNoTracking();
            return await q.Where(p => p.Idbien == id).Select(p => p.EmprendedorId).SingleOrDefaultAsync(ct);
        }
        var s = soloVisible ? ServiciosConsultas.Visibles(db, hoy) : db.Servicio.AsNoTracking();
        return await s.Where(p => p.Idbien == id).Select(p => p.EmprendedorId).SingleOrDefaultAsync(ct);
    }

    internal static object Pagina<T>(IReadOnlyList<T> items, int pagina, int tamanoPagina, long total) => new
    {
        items, pagina, tamanoPagina, total, totalPaginas = (total + tamanoPagina - 1) / tamanoPagina,
        tienePaginaAnterior = pagina > 1 && total > 0,
        tienePaginaSiguiente = (long)pagina * tamanoPagina < total,
    };
}
