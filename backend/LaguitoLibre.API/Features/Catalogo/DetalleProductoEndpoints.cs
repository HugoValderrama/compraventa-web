using System.Data;
using System.Text.Json;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Catalogo;

public static class DetalleProductoEndpoints
{
    public static RouteHandlerBuilder MapDetalleProductoPublico(this IEndpointRouteBuilder app)
    {
        return app.MapGet("/api/productos/{id}", ObtenerAsync)
            .AllowAnonymous()
            .WithName("ObtenerDetalleProductoPublico")
            .WithTags("Catálogo público")
            .WithSummary("Consulta el detalle público de un producto")
            .WithDescription(
                "Devuelve la publicación activa y vigente, sus características y variantes. " +
                "Comparte las reglas de precio y visibilidad del listado. Los precios propios " +
                "de las variantes se devuelven como precioVariante, sin trasladarles " +
                "automáticamente una rebaja definida para la publicación.")
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<Results<Ok<DetalleProductoDto>, ValidationProblem, ProblemHttpResult>> ObtenerAsync(
        int id,
        AppDbContext db,
        TimeProvider reloj,
        CancellationToken cancellationToken)
    {
        if (id <= 0)
        {
            return TypedResults.ValidationProblem(
                new Dictionary<string, string[]> { ["id"] = ["Debe ser un entero mayor que 0."] },
                title: "Identificador de producto inválido.");
        }

        var ahoraUtc = reloj.GetUtcNow().UtcDateTime;
        var hoy = ProductosConsultas.HoyEnChile(ahoraUtc);

        // Una misma instantánea de PostgreSQL para precio, características y variantes.
        await using var transaccion = await db.Database.BeginTransactionAsync(
            IsolationLevel.RepeatableRead, cancellationToken);

        var publicacion = ProductosConsultas.Visibles(db, hoy).Where(p => p.Idbien == id);
        var producto = await ProductosConsultas.Proyectar(publicacion, ahoraUtc)
            .SingleOrDefaultAsync(cancellationToken);

        if (producto is null)
            return NoDisponible();

        var datos = await publicacion.Select(p => new { p.Fechafin, p.Caracteristicas })
            .SingleAsync(cancellationToken);

        var variantes = await db.Varianteproducto.AsNoTracking()
            .Where(v => v.ProductoId == id)
            .OrderBy(v => v.Sku).ThenBy(v => v.Idvariante)
            .Select(v => new VarianteProductoDetalleDto(
                v.Idvariante, v.Sku, v.Talla, v.Color, v.Material, v.Preciovariante,
                v.Contiene.Where(c => c.ProductoId == id)
                    .Select(c => (long?)c.Stock).Sum() ?? 0L))
            .ToListAsync(cancellationToken);

        // PostgreSQL almacena JSONB válido. Clone conserva el elemento al disponer el documento.
        using var documento = JsonDocument.Parse(datos.Caracteristicas);
        var caracteristicas = documento.RootElement.Clone();
        ProductosConsultas.RedondearCalificacion(producto);

        var detalle = new DetalleProductoDto(producto, datos.Fechafin, caracteristicas, variantes);
        await transaccion.CommitAsync(cancellationToken);
        return TypedResults.Ok(detalle);
    }

    private static ProblemHttpResult NoDisponible() => TypedResults.Problem(
        statusCode: StatusCodes.Status404NotFound,
        title: "Producto no disponible.",
        detail: "No encontramos una publicación disponible con ese identificador.");
}
