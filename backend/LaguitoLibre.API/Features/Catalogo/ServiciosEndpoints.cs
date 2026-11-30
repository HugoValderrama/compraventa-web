using System.Data;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Catalogo;

public static class ServiciosEndpoints
{
    public static RouteHandlerBuilder MapServiciosPublicos(this IEndpointRouteBuilder app)
    {
        var listado = app.MapGet("/api/servicios", ListarAsync)
            .AllowAnonymous()
            .WithName("ListarServiciosPublicos")
            .WithTags("Catálogo público")
            .WithSummary("Consulta el catálogo público de servicios")
            .WithDescription(
                "Servicios activos y vigentes. Admite búsqueda por nombre o descripción, " +
                "categoría con sus descendientes, precio vigente, calificación, orden y " +
                "paginación. Incluye las comunas de atención registradas. Sin coincidencias " +
                "devuelve una página vacía. Los precios se expresan en pesos chilenos.");

        app.MapDetalleServicioPublico();
        return listado;
    }

    private static async Task<Results<Ok<PaginaServiciosDto>, ValidationProblem>> ListarAsync(
        [AsParameters] ParametrosServicios filtros,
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
            return TypedResults.ValidationProblem(errores, title: "Parámetros de búsqueda de servicios inválidos.");

        var ahoraUtc = reloj.GetUtcNow().UtcDateTime;
        var hoy = ServiciosConsultas.HoyEnChile(ahoraUtc);

        // Total, página, categorías y comunas comparten la misma instantánea.
        await using var transaccion = await db.Database.BeginTransactionAsync(
            IsolationLevel.RepeatableRead, cancellationToken);

        var servicios = ServiciosConsultas.Visibles(db, hoy);

        if (!string.IsNullOrEmpty(buscar))
        {
            var patron = "%" + buscar.Replace("!", "!!").Replace("%", "!%")
                .Replace("_", "!_") + "%";
            servicios = servicios.Where(s => EF.Functions.ILike(s.Nombre, patron, "!")
                || (s.Descripcion != null && EF.Functions.ILike(s.Descripcion, patron, "!")));
        }

        if (filtros.CategoriaId is int categoriaId)
        {
            var categorias = await ObtenerCategoriasAsync(db, categoriaId, cancellationToken);
            servicios = servicios.Where(s => s.Categoria.Any(c => categorias.Contains(c.Idcategoria)));
        }

        var consulta = ServiciosConsultas.Proyectar(servicios, ahoraUtc);

        if (filtros.PrecioMin is int minimo)
            consulta = consulta.Where(s => s.Precio >= minimo);
        if (filtros.PrecioMax is int maximo)
            consulta = consulta.Where(s => s.Precio <= maximo);
        if (filtros.CalificacionMin is > 0)
            consulta = consulta.Where(s => s.Calificacion >= filtros.CalificacionMin.Value);

        var total = await consulta.LongCountAsync(cancellationToken);
        var totalPaginas = total / tamanoPagina + (total % tamanoPagina == 0 ? 0 : 1);
        var ordenada = orden switch
        {
            "precio_asc" => consulta.OrderBy(s => s.Precio).ThenBy(s => s.Id),
            "precio_desc" => consulta.OrderByDescending(s => s.Precio).ThenBy(s => s.Id),
            "calificacion_desc" => consulta.OrderByDescending(s => s.Calificacion ?? 0m)
                .ThenBy(s => s.Id),
            "nombre_asc" => consulta.OrderBy(s => s.Nombre).ThenBy(s => s.Id),
            _ => consulta.OrderByDescending(s => s.FechaPublicacion).ThenByDescending(s => s.Id),
        };

        var salto = (int)(((long)pagina - 1) * tamanoPagina);
        // Consultas separadas para las dos colecciones, evitando su producto cartesiano.
        var items = await ordenada.Skip(salto).Take(tamanoPagina).AsSplitQuery()
            .ToListAsync(cancellationToken);
        foreach (var item in items)
            ServiciosConsultas.RedondearCalificacion(item);

        var categoriasDisponibles = await db.Categoria.AsNoTracking()
            .OrderBy(c => c.Nombre).ThenBy(c => c.Idcategoria)
            .Select(c => new CategoriaCatalogoDto(c.Idcategoria, c.Nombre))
            .ToListAsync(cancellationToken);

        await transaccion.CommitAsync(cancellationToken);
        return TypedResults.Ok(new PaginaServiciosDto(items, pagina, tamanoPagina, total, totalPaginas,
            pagina > 1 && total > 0, pagina < totalPaginas, categoriasDisponibles));
    }

    private static Dictionary<string, string[]> Validar(
        ParametrosServicios filtros, int pagina, int tamanoPagina, string orden, string? buscar)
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
                if (visitadas.Add(hijo))
                    pendientes.Enqueue(hijo);
        }
        return visitadas.ToArray();
    }
}
