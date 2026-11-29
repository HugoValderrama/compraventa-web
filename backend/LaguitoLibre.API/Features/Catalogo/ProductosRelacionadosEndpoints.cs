using System.Data;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Catalogo;

public static class ProductosRelacionadosEndpoints
{
    public static RouteHandlerBuilder MapProductosRelacionadosPublicos(this IEndpointRouteBuilder app)
    {
        return app.MapGet("/api/productos/{id}/relacionados", ObtenerAsync)
            .AllowAnonymous()
            .WithName("ObtenerProductosRelacionadosPublicos")
            .WithTags("Catálogo público")
            .WithSummary("Consulta los productos relacionados de una publicación")
            .WithDescription(
                "Usa las relaciones directas de ProductoRelacionado, desde Producto_ID " +
                "hacia Relacionado_ID. Tanto la publicación de origen como los resultados " +
                "deben estar activos y vigentes. No incluye el producto de origen. " +
                "Admite limite entre 1 y 12, con 4 por defecto. Ordena por fecha de " +
                "publicación descendente y luego por ID descendente. Comparte los precios, " +
                "stock y campos públicos del listado. Sin relaciones visibles devuelve " +
                "200 con items vacío. Los precios se expresan en pesos chilenos.")
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<Results<Ok<ProductosRelacionadosDto>, ValidationProblem, ProblemHttpResult>> ObtenerAsync(
        int id,
        int? limite,
        AppDbContext db,
        TimeProvider reloj,
        CancellationToken cancellationToken)
    {
        var cantidad = limite ?? 4;
        var errores = new Dictionary<string, string[]>();

        if (id <= 0)
            errores["id"] = ["Debe ser un entero mayor que 0."];

        if (cantidad is < 1 or > 12)
            errores["limite"] = ["Debe ser un entero entre 1 y 12."];

        if (errores.Count > 0)
            return TypedResults.ValidationProblem(errores, title: "Parámetros de productos relacionados inválidos.");

        var ahoraUtc = reloj.GetUtcNow().UtcDateTime;
        var hoy = ProductosConsultas.HoyEnChile(ahoraUtc);

        // Origen, relaciones y productos se leen desde una misma instantánea.
        await using var transaccion = await db.Database.BeginTransactionAsync(
            IsolationLevel.RepeatableRead, cancellationToken);

        var visibles = ProductosConsultas.Visibles(db, hoy);
        if (!await visibles.AnyAsync(p => p.Idbien == id, cancellationToken))
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Producto no disponible.",
                detail: "No encontramos una publicación disponible con ese identificador.");
        }

        // El modelo existente ya mapea esta entidad compartida. Los nombres de
        // las propiedades corresponden a las claves configuradas en AppDbContext.
        var idsRelacionados = db.Set<Dictionary<string, object>>("Productorelacionado")
            .AsNoTracking()
            .Where(r => EF.Property<int>(r, "ProductoId") == id)
            .Select(r => EF.Property<int>(r, "RelacionadoId"));

        var productos = visibles.Where(p => p.Idbien != id && idsRelacionados.Contains(p.Idbien));
        var items = await ProductosConsultas.Proyectar(productos, ahoraUtc)
            .OrderByDescending(p => p.FechaPublicacion).ThenByDescending(p => p.Id)
            .Take(cantidad)
            .ToListAsync(cancellationToken);

        foreach (var item in items)
            ProductosConsultas.RedondearCalificacion(item);

        await transaccion.CommitAsync(cancellationToken);
        return TypedResults.Ok(new ProductosRelacionadosDto(id, items));
    }
}
