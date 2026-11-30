using System.Data;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Features.Catalogo;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Comunidad;

internal static class InicioTiendaEndpoints
{
    internal static async Task<IResult> Inicio(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var ahora = clock.GetUtcNow().UtcDateTime;
        var hoy = ProductosConsultas.HoyEnChile(ahora);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var pq = ProductosConsultas.Visibles(db, hoy);
        var sq = ServiciosConsultas.Visibles(db, hoy);
        var totalProductos = await pq.LongCountAsync(ct);
        var totalServicios = await sq.LongCountAsync(ct);
        var productos = await ProductosConsultas.Proyectar(pq.OrderByDescending(p => p.Fechainicio)
            .ThenByDescending(p => p.Idbien).Take(6), ahora).ToListAsync(ct);
        var servicios = await ServiciosConsultas.Proyectar(sq.OrderByDescending(p => p.Fechainicio)
            .ThenByDescending(p => p.Idbien).Take(6), ahora).AsSplitQuery().ToListAsync(ct);
        productos.ForEach(ProductosConsultas.RedondearCalificacion);
        servicios.ForEach(ServiciosConsultas.RedondearCalificacion);
        var tiendas = await db.Emprendedor.AsNoTracking().Where(e =>
            pq.Any(p => p.EmprendedorId == e.UsuarioId) || sq.Any(s => s.EmprendedorId == e.UsuarioId))
            .OrderBy(e => e.UsuarioId).Take(12).Select(e => new
            {
                id = e.UsuarioId,
                nombre = e.Empresa != null ? e.Empresa.Razonsocial : e.Usuario.Nombre1 + " " + e.Usuario.Apellido1,
            }).ToListAsync(ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { totalProductos, totalServicios, productos, servicios, tiendas, moneda = "CLP" });
    }

    internal static async Task<IResult> Tienda(string emprendedorId, AppDbContext db, TimeProvider clock,
        CancellationToken ct, int paginaProductos = 1, int paginaServicios = 1, int tamanoPagina = 12)
    {
        if (!ComunidadConsultas.PaginacionValida(paginaProductos, tamanoPagina)
            || !ComunidadConsultas.PaginacionValida(paginaServicios, tamanoPagina))
            return ComunidadConsultas.Error("pagina", "Las páginas deben ser positivas y el tamaño debe estar entre 1 y 100.");
        var run = emprendedorId.Replace(".", "").Trim().ToUpperInvariant();
        if (run.Length is < 2 or > 10) return ComunidadConsultas.Error("emprendedorId", "El identificador de la tienda no es válido.");
        var ahora = clock.GetUtcNow().UtcDateTime;
        var hoy = ProductosConsultas.HoyEnChile(ahora);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var tienda = await db.Emprendedor.AsNoTracking().Where(e => e.UsuarioId == run).Select(e => new
        {
            id = e.UsuarioId,
            nombre = e.Empresa != null ? e.Empresa.Razonsocial : e.Usuario.Nombre1 + " " + e.Usuario.Apellido1,
            giro = e.Empresa != null ? e.Empresa.Giro : null,
            sitioWeb = e.Empresa != null ? e.Empresa.Paginaweb : null,
        }).SingleOrDefaultAsync(ct);
        if (tienda is null) return Results.Problem(statusCode: 404, title: "Tienda no encontrada.");
        var pq = ProductosConsultas.Visibles(db, hoy).Where(p => p.EmprendedorId == run);
        var sq = ServiciosConsultas.Visibles(db, hoy).Where(p => p.EmprendedorId == run);
        var np = await pq.LongCountAsync(ct);
        var ns = await sq.LongCountAsync(ct);
        var productos = await ProductosConsultas.Proyectar(pq.OrderByDescending(p => p.Fechainicio)
            .ThenByDescending(p => p.Idbien).Skip((paginaProductos - 1) * tamanoPagina).Take(tamanoPagina), ahora).ToListAsync(ct);
        var servicios = await ServiciosConsultas.Proyectar(sq.OrderByDescending(s => s.Fechainicio)
            .ThenByDescending(s => s.Idbien).Skip((paginaServicios - 1) * tamanoPagina).Take(tamanoPagina), ahora)
            .AsSplitQuery().ToListAsync(ct);
        productos.ForEach(ProductosConsultas.RedondearCalificacion);
        servicios.ForEach(ServiciosConsultas.RedondearCalificacion);
        await tx.CommitAsync(ct);
        return Results.Ok(new { tienda,
            productos = ComunidadConsultas.Pagina(productos, paginaProductos, tamanoPagina, np),
            servicios = ComunidadConsultas.Pagina(servicios, paginaServicios, tamanoPagina, ns), moneda = "CLP" });
    }
}
