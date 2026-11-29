using System.Data;
using System.Security.Claims;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using LaguitoLibre.API.Features.Catalogo;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace LaguitoLibre.API.Features.Comunidad;

internal static class PreguntasEndpoints
{
    internal static IQueryable<PreguntaPublicaDto> Proyectar(IQueryable<Pregunta> q) => q.Select(p => new PreguntaPublicaDto
    {
        Id = p.Idpregunta, Texto = p.Pregunta1, Fecha = p.Fecha,
        Tipo = p.Consulta != null ? "producto" : "servicio",
        PublicacionId = p.Consulta != null ? p.Consulta.ProductoId : p.Averigua!.ServicioId,
        PublicacionNombre = p.Consulta != null ? p.Consulta.Producto.Nombre : p.Averigua!.Servicio.Nombre,
        EmprendedorId = p.Consulta != null ? p.Consulta.Producto.EmprendedorId : p.Averigua!.Servicio.EmprendedorId,
        Autor = p.Consulta != null ? p.Consulta.Usuario.Nombre1 : p.Averigua!.Usuario.Nombre1,
        Respuesta = p.Contesta != null && p.Contesta.Respuesta.Estado
            ? new RespuestaPublicaDto(p.Contesta.Respuesta.Respuesta1, p.Contesta.Respuesta.Fecha) : null,
    });

    internal static async Task<IResult> Listar(AppDbContext db, ClaimsPrincipal user, TimeProvider clock,
        CancellationToken ct, string? tipo = null, int? publicacionId = null, string ambito = "publicas",
        string estado = "todas", int pagina = 1, int tamanoPagina = 12, int? preguntaId = null)
    {
        if (!ComunidadConsultas.PaginacionValida(pagina, tamanoPagina))
            return ComunidadConsultas.Error("pagina", "Usa páginas positivas y un tamaño entre 1 y 100.");
        if (ambito is not ("publicas" or "mias")) return ComunidadConsultas.Error("ambito", "Usa publicas o mias.");
        if (estado is not ("todas" or "pendientes" or "respondidas")) return ComunidadConsultas.Error("estado", "El estado no es válido.");
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var q = db.Pregunta.AsNoTracking().Where(p => p.Consulta != null || p.Averigua != null);
        if (ambito == "mias")
        {
            var run = ComunidadConsultas.Run(user);
            if (user.Identity?.IsAuthenticated != true || run is null) return Results.Unauthorized();
            q = q.Where(p => p.Consulta != null && p.Consulta.UsuarioId == run
                || p.Averigua != null && p.Averigua.UsuarioId == run);
        }
        else
        {
            if (!ComunidadConsultas.TipoValido(tipo) || publicacionId is not > 0)
                return ComunidadConsultas.Error("publicacionId", "Indica tipo producto o servicio y un identificador positivo.");
            var hoy = ProductosConsultas.HoyEnChile(clock.GetUtcNow().UtcDateTime);
            if (await ComunidadConsultas.Propietario(db, tipo!, publicacionId.Value, hoy, true, ct) is null)
                return ComunidadConsultas.NoDisponible();
            q = tipo == "producto" ? q.Where(p => p.Consulta != null && p.Consulta.ProductoId == publicacionId)
                : q.Where(p => p.Averigua != null && p.Averigua.ServicioId == publicacionId);
        }
        if (preguntaId is <= 0) return ComunidadConsultas.Error("preguntaId", "El identificador debe ser positivo.");
        if (preguntaId is not null) q = q.Where(p => p.Idpregunta == preguntaId);
        var resultado = await Paginar(q, estado, pagina, tamanoPagina, ct);
        await tx.CommitAsync(ct);
        return resultado;
    }

    internal static async Task<IResult> Recibidas(AppDbContext db, ClaimsPrincipal user, CancellationToken ct,
        string estado = "todas", int pagina = 1, int tamanoPagina = 12, int? preguntaId = null)
    {
        if (!ComunidadConsultas.PaginacionValida(pagina, tamanoPagina))
            return ComunidadConsultas.Error("pagina", "Usa páginas positivas y un tamaño entre 1 y 100.");
        if (estado is not ("todas" or "pendientes" or "respondidas")) return ComunidadConsultas.Error("estado", "El estado no es válido.");
        var run = ComunidadConsultas.Run(user);
        if (run is null || !await db.Emprendedor.AnyAsync(e => e.UsuarioId == run, ct)) return Results.Forbid();
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var q = db.Pregunta.AsNoTracking().Where(p => p.Consulta != null && p.Consulta.Producto.EmprendedorId == run
            || p.Averigua != null && p.Averigua.Servicio.EmprendedorId == run);
        if (preguntaId is <= 0) return ComunidadConsultas.Error("preguntaId", "El identificador debe ser positivo.");
        if (preguntaId is not null) q = q.Where(p => p.Idpregunta == preguntaId);
        var resultado = await Paginar(q, estado, pagina, tamanoPagina, ct);
        await tx.CommitAsync(ct);
        return resultado;
    }

    private static async Task<IResult> Paginar(IQueryable<Pregunta> q, string estado, int pagina, int tamano, CancellationToken ct)
    {
        // Estado de Pregunta no tiene un contrato de moderación en el esquema.
        // Una respuesta publicada se reconoce por Contesta + Respuesta.Estado.
        if (estado == "pendientes") q = q.Where(p => p.Contesta == null);
        if (estado == "respondidas") q = q.Where(p => p.Contesta != null && p.Contesta.Respuesta.Estado);
        var total = await q.LongCountAsync(ct);
        var items = await Proyectar(q.OrderByDescending(p => p.Fecha).ThenByDescending(p => p.Idpregunta)
            .Skip((pagina - 1) * tamano).Take(tamano)).ToListAsync(ct);
        return Results.Ok(ComunidadConsultas.Pagina(items, pagina, tamano, total));
    }

    internal static async Task<IResult> Crear(NuevaPregunta body, AppDbContext db, ClaimsPrincipal user,
        TimeProvider clock, CancellationToken ct)
    {
        if (!ComunidadConsultas.TipoValido(body.Tipo) || body.PublicacionId is not > 0)
            return ComunidadConsultas.Error("publicacionId", "Indica tipo producto o servicio y un identificador positivo.");
        var texto = body.Texto?.Trim();
        if (string.IsNullOrWhiteSpace(texto) || texto.Length > 300)
            return ComunidadConsultas.Error("texto", "Escribe una pregunta de 1 a 300 caracteres.");
        var run = ComunidadConsultas.Run(user);
        if (run is null || !await db.Usuario.AnyAsync(u => u.Run == run, ct)) return Results.Unauthorized();
        var hoy = ProductosConsultas.HoyEnChile(clock.GetUtcNow().UtcDateTime);
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var propietario = await ComunidadConsultas.Propietario(db, body.Tipo!, body.PublicacionId.Value, hoy, true, ct);
        if (propietario is null) return ComunidadConsultas.NoDisponible();
        if (propietario == run) return Results.Problem(statusCode: 403, title: "No puedes preguntarte a ti mismo.");
        var pregunta = new Pregunta { Pregunta1 = texto, Estado = false };
        if (body.Tipo == "producto") pregunta.Consulta = new Consulta { UsuarioId = run, ProductoId = body.PublicacionId.Value };
        else pregunta.Averigua = new Averigua { UsuarioId = run, ServicioId = body.PublicacionId.Value };
        db.Pregunta.Add(pregunta);
        await db.SaveChangesAsync(ct);
        var resultado = await Proyectar(db.Pregunta.Where(p => p.Idpregunta == pregunta.Idpregunta)).SingleAsync(ct);
        await tx.CommitAsync(ct);
        return Results.Created($"/api/preguntas?tipo={body.Tipo}&publicacionId={body.PublicacionId}", resultado);
    }

    internal static async Task<IResult> Responder(int id, NuevaRespuesta body, AppDbContext db, ClaimsPrincipal user, CancellationToken ct)
    {
        if (id <= 0) return ComunidadConsultas.Error("id", "El identificador debe ser positivo.");
        var texto = body.Texto?.Trim();
        if (string.IsNullOrWhiteSpace(texto) || texto.Length > 300)
            return ComunidadConsultas.Error("texto", "Escribe una respuesta de 1 a 300 caracteres.");
        var run = ComunidadConsultas.Run(user);
        if (run is null || !await db.Emprendedor.AnyAsync(e => e.UsuarioId == run, ct)) return Results.Forbid();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Serializa respuestas al mismo ID. El índice UNIQUE de Contesta también protege
        // contra otros procesos que no utilicen este bloqueo. No deja respuestas huérfanas.
        var bloqueo = ((long)0x4c51 << 32) | (uint)id;
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({bloqueo})", ct);
        var pregunta = await db.Pregunta.Include(p => p.Consulta).ThenInclude(c => c!.Producto)
            .Include(p => p.Averigua).ThenInclude(a => a!.Servicio).Include(p => p.Contesta)
            .SingleOrDefaultAsync(p => p.Idpregunta == id, ct);
        var propietario = pregunta?.Consulta?.Producto.EmprendedorId ?? pregunta?.Averigua?.Servicio.EmprendedorId;
        if (pregunta is null || propietario != run)
            return Results.Problem(statusCode: 404, title: "Pregunta no encontrada en tus publicaciones.");
        if (pregunta.Contesta is not null) return Results.Problem(statusCode: 409, title: "Esta pregunta ya tiene una respuesta.");
        pregunta.Contesta = new Contesta { UsuarioId = run, Respuesta = new Respuesta { Respuesta1 = texto, Estado = true } };
        pregunta.Estado = true;
        try
        {
            await db.SaveChangesAsync(ct);
            var dto = await Proyectar(db.Pregunta.Where(p => p.Idpregunta == id)).SingleAsync(ct);
            await tx.CommitAsync(ct);
            return Results.Ok(dto);
        }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: "23505" })
        {
            return Results.Problem(statusCode: 409, title: "Esta pregunta ya tiene una respuesta.");
        }
    }
}
