using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Catalogo;

public static class ProductosEndpoints
{
    public static RouteHandlerBuilder MapProductosPublicos(this IEndpointRouteBuilder app)
    {
        var listado = app.MapGet("/api/productos", ListarAsync)
            .AllowAnonymous()
            .WithName("ListarProductosPublicos")
            .WithTags("Catálogo público")
            .WithSummary("Consulta el catálogo público de productos")
            .WithDescription(
                "Productos activos y vigentes. Admite búsqueda, categoría con sus " +
                "descendientes, precio vigente, calificación, orden y paginación. " +
                "Los precios se expresan en pesos chilenos.");

        app.MapDetalleProductoPublico();
        app.MapProductosRelacionadosPublicos();
        return listado;
    }

    private static async Task<Results<Ok<PaginaProductosDto>, ValidationProblem>> ListarAsync(
        [AsParameters] ParametrosProductos filtros,
        AppDbContext db,
        TimeProvider reloj,
        CancellationToken cancellationToken)
    {
        var pagina = filtros.Pagina ?? 1;
        var tamanoPagina = filtros.TamanoPagina ?? 12;
        var orden = filtros.Orden?.Trim().ToLowerInvariant() ?? "recientes";
        var buscar = filtros.Buscar?.Trim();
        var errores = Validar(filtros, pagina, tamanoPagina, orden, buscar);

        if (errores.Count > 0)
            return TypedResults.ValidationProblem(errores, title: "Parámetros de búsqueda inválidos.");

        // Se captura un solo instante para todas las consultas de esta petición.
        var ahoraUtc = reloj.GetUtcNow().UtcDateTime;
        var hoy = ProductosConsultas.HoyEnChile(ahoraUtc);

        var productos = ProductosConsultas.Visibles(db, hoy);

        if (!string.IsNullOrEmpty(buscar))
        {
            // %, _ y ! se buscan literalmente; no funcionan como comodines del usuario.
            var patron = "%" + buscar.Replace("!", "!!").Replace("%", "!%")
                .Replace("_", "!_") + "%";

            productos = productos.Where(p => EF.Functions.ILike(p.Nombre, patron, "!")
                || (p.Descripcion != null && EF.Functions.ILike(p.Descripcion, patron, "!")));
        }

        if (filtros.CategoriaId is int categoriaId)
        {
            var categorias = await ObtenerCategoriasAsync(db, categoriaId, cancellationToken);
            productos = productos.Where(p => p.Categoria.Any(c => categorias.Contains(c.Idcategoria)));
        }

        var consulta = ProductosConsultas.Proyectar(productos, ahoraUtc);

        if (filtros.PrecioMin is int minimo)
            consulta = consulta.Where(p => p.Precio >= minimo);

        if (filtros.PrecioMax is int maximo)
            consulta = consulta.Where(p => p.Precio <= maximo);

        // Cero significa "sin mínimo" y conserva los productos todavía sin reseñas.
        if (filtros.CalificacionMin is > 0)
        {
            var minimoCalificacion = filtros.CalificacionMin.Value;
            consulta = consulta.Where(p => p.Calificacion >= minimoCalificacion);
        }

        // Se cuenta después de filtrar y antes de paginar.
        var total = await consulta.LongCountAsync(cancellationToken);
        var totalPaginas = total / tamanoPagina + (total % tamanoPagina == 0 ? 0 : 1);

        // El ID desempata todos los órdenes para que la paginación sea estable.
        var ordenada = orden switch
        {
            "precio_asc" => consulta.OrderBy(p => p.Precio).ThenBy(p => p.Id),
            "precio_desc" => consulta.OrderByDescending(p => p.Precio).ThenBy(p => p.Id),
            "calificacion_desc" => consulta.OrderByDescending(p => p.Calificacion ?? 0m)
                .ThenBy(p => p.Id),
            "nombre_asc" => consulta.OrderBy(p => p.Nombre).ThenBy(p => p.Id),
            _ => consulta.OrderByDescending(p => p.FechaPublicacion).ThenByDescending(p => p.Id),
        };

        var salto = (int)(((long)pagina - 1) * tamanoPagina);
        var items = await ordenada.Skip(salto).Take(tamanoPagina).ToListAsync(cancellationToken);

        // Se redondea la presentación; el filtro usó el promedio real en PostgreSQL.
        foreach (var item in items)
            ProductosConsultas.RedondearCalificacion(item);

        // El selector no debe depender de las categorías de una sola página.
        // Esta es la taxonomía pública completa; no se crea otro endpoint.
        var categoriasDisponibles = await db.Categoria.AsNoTracking()
            .OrderBy(c => c.Nombre).ThenBy(c => c.Idcategoria)
            .Select(c => new CategoriaCatalogoDto(c.Idcategoria, c.Nombre))
            .ToListAsync(cancellationToken);

        return TypedResults.Ok(new PaginaProductosDto(
            items, pagina, tamanoPagina, total, totalPaginas,
            pagina > 1 && total > 0, pagina < totalPaginas, categoriasDisponibles));
    }

    private static Dictionary<string, string[]> Validar(
        ParametrosProductos filtros, int pagina, int tamanoPagina, string orden, string? buscar)
    {
        var errores = new Dictionary<string, string[]>();

        if (pagina < 1)
            errores["pagina"] = ["Debe ser un entero mayor o igual a 1."];

        if (tamanoPagina is < 1 or > 100)
            errores["tamanoPagina"] = ["Debe ser un entero entre 1 y 100."];

        if (pagina >= 1 && tamanoPagina is >= 1 and <= 100
            && ((long)pagina - 1) * tamanoPagina > int.MaxValue)
            errores["pagina"] = ["La página solicitada supera el límite permitido."];

        if (filtros.CategoriaId is <= 0)
            errores["categoriaId"] = ["Debe ser un entero mayor que 0."];

        if (filtros.PrecioMin is < 0)
            errores["precioMin"] = ["Debe ser un entero mayor o igual a 0."];

        if (filtros.PrecioMax is < 0)
            errores["precioMax"] = ["Debe ser un entero mayor o igual a 0."];

        if (filtros.PrecioMin.HasValue && filtros.PrecioMax.HasValue
            && filtros.PrecioMin.Value > filtros.PrecioMax.Value)
            errores["precioMax"] = ["Debe ser mayor o igual al precio mínimo."];

        if (filtros.CalificacionMin is < 0 or > 5)
            errores["calificacionMin"] = ["Debe ser un número entre 0 y 5."];

        if (buscar?.Length > 100)
            errores["buscar"] = ["La búsqueda admite un máximo de 100 caracteres."];

        if (orden is not ("recientes" or "precio_asc" or "precio_desc"
            or "calificacion_desc" or "nombre_asc"))
            errores["orden"] = ["Usa recientes, precio_asc, precio_desc, calificacion_desc o nombre_asc."];

        return errores;
    }

    private static async Task<int[]> ObtenerCategoriasAsync(
        AppDbContext db, int categoriaId, CancellationToken cancellationToken)
    {
        var relaciones = await db.Categoria.AsNoTracking()
            .Select(c => new { c.Idcategoria, c.CategoriapadreId })
            .ToListAsync(cancellationToken);

        var hijos = relaciones.Where(c => c.CategoriapadreId.HasValue)
            .ToLookup(c => c.CategoriapadreId!.Value, c => c.Idcategoria);
        var visitadas = new HashSet<int> { categoriaId };
        var pendientes = new Queue<int>();
        pendientes.Enqueue(categoriaId);

        while (pendientes.TryDequeue(out var actual))
        {
            foreach (var hijo in hijos[actual])
            {
                if (visitadas.Add(hijo))
                    pendientes.Enqueue(hijo);
            }
        }

        return visitadas.ToArray();
    }
}
