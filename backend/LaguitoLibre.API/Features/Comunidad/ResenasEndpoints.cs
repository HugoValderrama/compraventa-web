using System.Data;
using System.Security.Claims;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Features.Catalogo;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace LaguitoLibre.API.Features.Comunidad;

internal static class ResenasEndpoints
{

internal static async Task<IResult> Mias(
    AppDbContext db,
    ClaimsPrincipal user,
    CancellationToken ct)
{
    var run = ComunidadConsultas.Run(user);

    if (run is null)
        return Results.Unauthorized();

    await using var tx = await db.Database.BeginTransactionAsync(
        IsolationLevel.RepeatableRead, ct);

    // RESEÑAS DE PRODUCTOS

    var resenasProductos = await db.Produce
        .AsNoTracking()
        .Where(p => p.Venta.ClienteId == run)
        .Select(p => new ResenaClienteDto
        {
            Id = p.CalificacionId,
            Tipo = "producto",
            PublicacionId = p.ProductoId,
            VentaId = p.VentaId,
            Titulo = p.Producto.Nombre,
            Calificacion = p.Calificacion.Puntuacion,
            Comentario = p.Calificacion.Comentario,
            Fecha = p.Calificacion.Fecha
        })
        .ToListAsync(ct);

    // RESEÑAS DE SERVICIOS

    var resenasServicios = await db.Evalua
        .AsNoTracking()
        .Where(e => e.Adquiere.Venta.ClienteId == run)
        .Select(e => new ResenaClienteDto
        {
            Id = e.CalificacionId,
            Tipo = "servicio",
            PublicacionId = e.ServicioId,
            VentaId = e.VentaId,
            Titulo = e.Adquiere.Servicio.Nombre,
            Calificacion = e.Calificacion.Puntuacion,
            Comentario = e.Calificacion.Comentario,
            Fecha = e.Calificacion.Fecha
        })
        .ToListAsync(ct);

    // PRODUCTOS PENDIENTES DE CALIFICAR

    var pendientesProductos = await db.Compra
        .AsNoTracking()
        .Where(c =>
            c.Venta.ClienteId == run &&
            c.Venta.Estadopago == "Pagada" &&
            c.Venta.EmprendedorId != run &&
            c.Producto.EmprendedorId == c.Venta.EmprendedorId &&
            !c.Venta.Produce.Any(p =>
                p.ProductoId == c.ProductoId))
        .Select(c => new
        {
            c.VentaId,
            PublicacionId = c.ProductoId,
            Nombre = c.Producto.Nombre,
            Fecha = c.Venta.Fechaventa
        })
        .Distinct()
        .ToListAsync(ct);

    // SERVICIOS PENDIENTES DE CALIFICAR

    var pendientesServicios = await db.Adquiere
        .AsNoTracking()
        .Where(a =>
            a.Venta.ClienteId == run &&
            a.Venta.Estadopago == "Pagada" &&
            a.Venta.EmprendedorId != run &&
            a.Servicio.EmprendedorId == a.Venta.EmprendedorId &&
            a.Evalua == null)
        .Select(a => new
        {
            a.VentaId,
            PublicacionId = a.ServicioId,
            Nombre = a.Servicio.Nombre,
            Fecha = a.Venta.Fechaventa
        })
        .Distinct()
        .ToListAsync(ct);

    // UNIFICAR HISTORIAL

    var resenas = resenasProductos
        .Concat(resenasServicios)
        .OrderByDescending(r => r.Fecha)
        .ThenByDescending(r => r.Id)
        .ToList();

    // UNIFICAR PENDIENTES

    var pendientes = pendientesProductos
        .Select(p => new PendienteCalificarDto
        {
            Id = $"producto-{p.VentaId}-{p.PublicacionId}",
            Tipo = "producto",
            PublicacionId = p.PublicacionId,
            VentaId = p.VentaId,
            Nombre = p.Nombre,
            Fecha = p.Fecha
        })
        .Concat(pendientesServicios.Select(s =>
            new PendienteCalificarDto
            {
                Id = $"servicio-{s.VentaId}-{s.PublicacionId}",
                Tipo = "servicio",
                PublicacionId = s.PublicacionId,
                VentaId = s.VentaId,
                Nombre = s.Nombre,
                Fecha = s.Fecha
            }))
        .OrderByDescending(p => p.Fecha)
        .ToList();

    await tx.CommitAsync(ct);

    return Results.Ok(new
    {
        resenas,
        pendientes
    });
}

    internal static async Task<IResult> Listar(AppDbContext db, TimeProvider clock, ClaimsPrincipal user,
        CancellationToken ct, string? tipo = null, int? publicacionId = null, int pagina = 1, int tamanoPagina = 12)
    {
        if (!ComunidadConsultas.TipoValido(tipo) || publicacionId is not > 0)
            return ComunidadConsultas.Error("publicacionId", "Indica tipo producto o servicio y un identificador positivo.");
        if (!ComunidadConsultas.PaginacionValida(pagina, tamanoPagina))
            return ComunidadConsultas.Error("pagina", "Usa páginas positivas y un tamaño entre 1 y 100.");
        var hoy = ProductosConsultas.HoyEnChile(clock.GetUtcNow().UtcDateTime);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var propietario = await ComunidadConsultas.Propietario(db, tipo!, publicacionId.Value, hoy, true, ct);
        if (propietario is null) return ComunidadConsultas.NoDisponible();
        var q = tipo == "producto"
            ? db.Produce.Where(p => p.ProductoId == publicacionId).Select(p => new ResenaPublicaDto { Id = p.CalificacionId, Autor = p.Venta.Cliente.Usuario.Nombre1, Puntuacion = p.Calificacion.Puntuacion, Comentario = p.Calificacion.Comentario, Fecha = p.Calificacion.Fecha })
            : db.Evalua.Where(p => p.ServicioId == publicacionId).Select(p => new ResenaPublicaDto { Id = p.CalificacionId, Autor = p.Adquiere.Venta.Cliente.Usuario.Nombre1, Puntuacion = p.Calificacion.Puntuacion, Comentario = p.Calificacion.Comentario, Fecha = p.Calificacion.Fecha });
        var total = await q.LongCountAsync(ct);
        var promedio = await q.Select(r => (decimal?)r.Puntuacion).AverageAsync(ct);
        var items = await q.OrderByDescending(r => r.Fecha).ThenByDescending(r => r.Id)
            .Skip((pagina - 1) * tamanoPagina).Take(tamanoPagina).ToListAsync(ct);
        // Solo el usuario autenticado recibe sus propias ventas pendientes de reseña.
        var run = ComunidadConsultas.Run(user);
        var compras = db.Venta.AsNoTracking().Where(v => v.ClienteId == run && v.Estadopago == "Pagada"
            && v.EmprendedorId == propietario && v.EmprendedorId != run);
        compras = tipo == "producto"
            ? compras.Where(v => v.Compra.Any(c => c.ProductoId == publicacionId)
                && !v.Produce.Any(p => p.ProductoId == publicacionId))
            : compras.Where(v => v.Adquiere.Any(a => a.ServicioId == publicacionId && a.Evalua == null));
        var comprasElegibles = user.Identity?.IsAuthenticated == true && run is not null
            ? await compras.OrderByDescending(v => v.Fechaventa).ThenByDescending(v => v.Idventa)
                .Take(100).Select(v => new { ventaId = v.Idventa, fecha = v.Fechaventa }).ToListAsync(ct) : null;
        await tx.CommitAsync(ct);
        return Results.Ok(new { items, pagina, tamanoPagina, total,
            totalPaginas = (total + tamanoPagina - 1) / tamanoPagina,
            tienePaginaAnterior = pagina > 1 && total > 0, tienePaginaSiguiente = (long)pagina * tamanoPagina < total,
            promedio = promedio is decimal p ? Math.Round(p, 2, MidpointRounding.AwayFromZero) : (decimal?)null,
            comprasElegibles });
    }

    internal static async Task<IResult> Crear(NuevaResena body, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        if (!ComunidadConsultas.TipoValido(body.Tipo) || body.PublicacionId is not > 0 || body.VentaId is not > 0)
            return ComunidadConsultas.Error("publicacionId", "Indica tipo, publicación y venta válidos.");
        if (body.Puntuacion is not (>= 1 and <= 5)) return ComunidadConsultas.Error("puntuacion", "La puntuación debe ser un entero de 1 a 5.");
        var comentario = body.Comentario?.Trim();
        if (comentario?.Length > 300) return ComunidadConsultas.Error("comentario", "El comentario puede tener hasta 300 caracteres.");
        var run = ComunidadConsultas.Run(user);
        if (run is null) return Results.Unauthorized();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // FOR UPDATE evita que una venta cambie de estado durante la validación
        // y serializa reseñas concurrentes de esa venta, incluso con varias instancias.
        var venta = await db.Venta.FromSqlInterpolated($"SELECT * FROM venta WHERE idventa = {body.VentaId.Value} FOR UPDATE")
            .SingleOrDefaultAsync(ct);
        if (venta is null || venta.ClienteId != run) return Results.Problem(statusCode: 404, title: "Compra no encontrada.");
        if (venta.Estadopago != "Pagada" || venta.EmprendedorId == run)
            return Results.Problem(statusCode: 403, title: "Solo puedes reseñar compras pagadas a otro vendedor.");
        var hoy = ProductosConsultas.HoyEnChile(clock.GetUtcNow().UtcDateTime);
        var propietario = await ComunidadConsultas.Propietario(db, body.Tipo!, body.PublicacionId.Value, hoy, false, ct);
        if (propietario is null || propietario != venta.EmprendedorId)
            return Results.Problem(statusCode: 403, title: "La publicación no corresponde al vendedor de esta compra.");
        var compro = body.Tipo == "producto"
            ? await db.Compra.AnyAsync(c => c.VentaId == venta.Idventa && c.ProductoId == body.PublicacionId, ct)
            : await db.Adquiere.AnyAsync(c => c.VentaId == venta.Idventa && c.ServicioId == body.PublicacionId, ct);
        if (!compro) return Results.Problem(statusCode: 403, title: "Esta publicación no está incluida en tu compra.");
        var duplicada = body.Tipo == "producto"
            ? await db.Produce.AnyAsync(c => c.VentaId == venta.Idventa && c.ProductoId == body.PublicacionId, ct)
            : await db.Evalua.AnyAsync(c => c.VentaId == venta.Idventa && c.ServicioId == body.PublicacionId, ct);
        if (duplicada) return Results.Problem(statusCode: 409, title: "Ya reseñaste esta publicación en esa compra.");
        var calificacion = new Calificacion { Puntuacion = body.Puntuacion.Value, Comentario = string.IsNullOrEmpty(comentario) ? null : comentario };
        if (body.Tipo == "producto") calificacion.Produce = new Produce { VentaId = venta.Idventa, ProductoId = body.PublicacionId.Value };
        else calificacion.Evalua = new Evalua { VentaId = venta.Idventa, ServicioId = body.PublicacionId.Value };
        db.Calificacion.Add(calificacion);
        try
        {
            await db.SaveChangesAsync(ct);
            var nombre = await db.Usuario.Where(u => u.Run == run).Select(u => u.Nombre1).SingleAsync(ct);
            await tx.CommitAsync(ct);
            return Results.Created($"/api/resenas?tipo={body.Tipo}&publicacionId={body.PublicacionId}",
                new ResenaPublicaDto { Id = calificacion.Idcalificacion, Autor = nombre, Puntuacion = calificacion.Puntuacion, Comentario = calificacion.Comentario, Fecha = calificacion.Fecha });
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: "23505" })
        {
            return Results.Problem(statusCode: 409, title: "Ya reseñaste esta publicación en esa compra.");
        }
    }
}
