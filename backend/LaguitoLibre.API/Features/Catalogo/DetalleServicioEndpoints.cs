using System.Data;
using System.Text.Json;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Catalogo;

public static class DetalleServicioEndpoints
{
    public static RouteHandlerBuilder MapDetalleServicioPublico(this IEndpointRouteBuilder app)
    {
        return app.MapGet("/api/servicios/{id}", ObtenerAsync)
            .AllowAnonymous()
            .WithName("ObtenerDetalleServicioPublico")
            .WithTags("Catálogo público")
            .WithSummary("Consulta el detalle público de un servicio")
            .WithDescription(
                "Devuelve un servicio activo y vigente, su fecha de término y el JSON de " +
                "características registrado. Comparte las reglas de precios, ofertas, " +
                "calificaciones, categorías y comunas de atención del listado. Los precios " +
                "se expresan en pesos chilenos. Publicaciones inexistentes u ocultas " +
                "devuelven el mismo 404 público.")
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<Results<Ok<DetalleServicioDto>, ValidationProblem, ProblemHttpResult>> ObtenerAsync(
        int id,
        AppDbContext db,
        TimeProvider reloj,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
        {
            return TypedResults.ValidationProblem(
                new Dictionary<string, string[]> { ["id"] = ["Debe ser un entero mayor que 0."] },
                title: "Identificador de servicio inválido.");
        }

        var ahoraUtc = reloj.GetUtcNow().UtcDateTime;
        var hoy = ServiciosConsultas.HoyEnChile(ahoraUtc);
        await using var transaccion = await db.Database.BeginTransactionAsync(
            IsolationLevel.RepeatableRead, cancellationToken);

        var publicacion = ServiciosConsultas.Visibles(db, hoy).Where(s => s.Idbien == id);
        // Las dos colecciones comparten la instantánea sin multiplicar sus filas.
        var servicio = await ServiciosConsultas.Proyectar(publicacion, ahoraUtc)
            .AsSplitQuery().SingleOrDefaultAsync(cancellationToken);

        if (servicio is null)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Servicio no disponible.",
                detail: "No encontramos una publicación de servicio disponible con ese identificador.");
        }

        var datos = await publicacion.Select(s => new { s.Fechafin, s.Caracteristicas })
            .SingleAsync(cancellationToken);
        using var documento = JsonDocument.Parse(datos.Caracteristicas);
        var caracteristicas = documento.RootElement.Clone();
        ServiciosConsultas.RedondearCalificacion(servicio);

        await transaccion.CommitAsync(cancellationToken);
        return TypedResults.Ok(new DetalleServicioDto(servicio, datos.Fechafin, caracteristicas));
    }
}
