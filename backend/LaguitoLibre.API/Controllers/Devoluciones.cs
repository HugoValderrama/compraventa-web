using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features;

/* ------------------------------------------------------------------ */
/* DTOs y utilidades                                                   */
/* ------------------------------------------------------------------ */

public record SolicitarDevolucionDto(int VentaId, int ProductoId, string Motivo);

public record AprobarDevolucionDto(int MontoReembolso);

public record DevolucionDto(
    int Id,
    string Estado,          // Solicitada | Aprobada | Rechazada
    string Motivo,
    int MontoReembolso,     // 0 hasta que el admin apruebe
    int VentaId,
    int ProductoId,
    string ProductoNombre,
    DateOnly Fecha,
    string ClienteId,
    string ClienteNombre);

public static class DevolucionExtensions
{
    // Devolucion.Estado es bool? en la base: null = solicitada, true = aprobada, false = rechazada.
    public static string EstadoTexto(this Devolucion d) => d.Estado switch
    {
        null => "Solicitada",
        true => "Aprobada",
        false => "Rechazada",
    };

    public static IQueryable<Devolucion> ConDetalle(this IQueryable<Devolucion> q) =>
        q.Include(d => d.Devuelve).ThenInclude(v => v.Producto)
         .Include(d => d.Devuelve).ThenInclude(v => v.Cliente).ThenInclude(c => c.Usuario)
         .AsSplitQuery();

    public static DevolucionDto ADto(this Devolucion d)
    {
        var v = d.Devuelve.First();
        var usuario = v.Cliente.Usuario;

        return new DevolucionDto(
            d.Iddevolucion,
            d.EstadoTexto(),
            d.Motivo,
            d.Montoreembolso,
            v.VentaId,
            v.ProductoId,
            v.Producto.Nombre,
            v.Fecha,
            v.ClienteId,
            $"{usuario.Nombre1} {usuario.Apellido1}".Trim());
    }
}

/* ------------------------------------------------------------------ */
/* Cliente: solicitar, listar, detalle                                 */
/* ------------------------------------------------------------------ */

[ApiController]
[Route("api/devoluciones")]
[Authorize(Roles = Roles.Cliente)]
public class DevolucionesController(AppDbContext db, IConfiguration config) : ControllerBase
{
    // POST /api/devoluciones   { "ventaId": 1, "productoId": 3, "motivo": "Llegó roto" }
    [HttpPost]
    public async Task<ActionResult<DevolucionDto>> Solicitar(
        SolicitarDevolucionDto dto, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var motivo = dto.Motivo?.Trim() ?? "";
        if (motivo.Length == 0)
            return BadRequest(new { error = "Indica el motivo de la devolución." });
        if (motivo.Length > 100)
            return BadRequest(new { error = "El motivo puede tener hasta 100 caracteres." });

        // La compra debe existir y ser de este cliente.
        var compra = await db.Compra.FirstOrDefaultAsync(
            c => c.VentaId == dto.VentaId && c.ProductoId == dto.ProductoId && c.ClienteId == run, ct);
        if (compra is null)
            return NotFound(new { error = "No encontramos esa compra." });

        var plazoDias = config.GetValue("Devoluciones:PlazoDias", 10);
        if (compra.Fecha.AddDays(plazoDias) < DateTime.Now)
            return Conflict(new { error = $"Pasó el plazo de {plazoDias} días para pedir la devolución." });

        // No se acepta otra solicitud si ya hay una pendiente o aprobada para ese producto.
        var yaExiste = await db.Devuelve.AnyAsync(
            v => v.VentaId == dto.VentaId && v.ProductoId == dto.ProductoId && v.Devolucion.Estado != false, ct);
        if (yaExiste)
            return Conflict(new { error = "Ya existe una devolución en curso o aprobada para este producto." });

        var devolucion = new Devolucion { Motivo = motivo, Estado = null, Montoreembolso = 0 };
        devolucion.Devuelve.Add(new Devuelve
        {
            ProductoId = dto.ProductoId,
            VentaId = dto.VentaId,
            ClienteId = run,
            Fecha = Fechas.Hoy(),
        });

        db.Devolucion.Add(devolucion);
        await db.SaveChangesAsync(ct);

        var creada = await db.Devolucion.ConDetalle()
            .FirstAsync(d => d.Iddevolucion == devolucion.Iddevolucion, ct);

        return StatusCode(StatusCodes.Status201Created, creada.ADto());
    }

    // GET /api/devoluciones
    [HttpGet]
    public async Task<ActionResult<List<DevolucionDto>>> Listar(CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var lista = await db.Devolucion.ConDetalle()
            .Where(d => d.Devuelve.Any(v => v.ClienteId == run))
            .OrderByDescending(d => d.Iddevolucion)
            .ToListAsync(ct);

        return lista.Select(d => d.ADto()).ToList();
    }

    // GET /api/devoluciones/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<DevolucionDto>> Obtener(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var devolucion = await db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id && d.Devuelve.Any(v => v.ClienteId == run), ct);

        return devolucion is null ? NotFound() : devolucion.ADto();
    }
}

/* ------------------------------------------------------------------ */
/* Administrador: listar, aprobar (reembolso), rechazar                */
/* ------------------------------------------------------------------ */

[ApiController]
[Route("api/admin/devoluciones")]
[Authorize(Roles = Roles.Admin)]
public class DevolucionesAdminController(AppDbContext db) : ControllerBase
{
    // GET /api/admin/devoluciones?estado=solicitada|aprobada|rechazada
    [HttpGet]
    public async Task<ActionResult<List<DevolucionDto>>> Listar(
        [FromQuery] string? estado, CancellationToken ct)
    {
        var consulta = db.Devolucion.ConDetalle();

        consulta = estado?.Trim().ToLowerInvariant() switch
        {
            "solicitada" => consulta.Where(d => d.Estado == null),
            "aprobada" => consulta.Where(d => d.Estado == true),
            "rechazada" => consulta.Where(d => d.Estado == false),
            _ => consulta,
        };

        var lista = await consulta.OrderByDescending(d => d.Iddevolucion).ToListAsync(ct);
        return lista.Select(d => d.ADto()).ToList();
    }

    // GET /api/admin/devoluciones/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<DevolucionDto>> Obtener(int id, CancellationToken ct)
    {
        var devolucion = await db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id, ct);

        return devolucion is null ? NotFound() : devolucion.ADto();
    }

    // POST /api/admin/devoluciones/5/aprobar   { "montoReembolso": 12000 }
    // El monto lo define el admin y no puede superar el total de la venta.
    [HttpPost("{id:int}/aprobar")]
    public async Task<ActionResult<DevolucionDto>> Aprobar(
        int id, AprobarDevolucionDto dto, CancellationToken ct)
    {
        var devolucion = await db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id, ct);
        if (devolucion is null) return NotFound();

        if (devolucion.Estado is not null)
            return Conflict(new { error = $"La devolución ya fue resuelta ({devolucion.EstadoTexto().ToLowerInvariant()})." });

        var ventaId = devolucion.Devuelve.First().VentaId;
        var totalVenta = await db.Venta
            .Where(v => v.Idventa == ventaId)
            .Select(v => v.Totalconiva)
            .FirstOrDefaultAsync(ct);

        if (dto.MontoReembolso < 1 || dto.MontoReembolso > totalVenta)
            return BadRequest(new { error = $"El monto debe estar entre 1 y el total de la venta ({totalVenta})." });

        devolucion.Estado = true;
        devolucion.Montoreembolso = dto.MontoReembolso;
        await db.SaveChangesAsync(ct);

        return devolucion.ADto();
    }

    // POST /api/admin/devoluciones/5/rechazar
    [HttpPost("{id:int}/rechazar")]
    public async Task<ActionResult<DevolucionDto>> Rechazar(int id, CancellationToken ct)
    {
        var devolucion = await db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id, ct);
        if (devolucion is null) return NotFound();

        if (devolucion.Estado is not null)
            return Conflict(new { error = $"La devolución ya fue resuelta ({devolucion.EstadoTexto().ToLowerInvariant()})." });

        devolucion.Estado = false;
        await db.SaveChangesAsync(ct);

        return devolucion.ADto();
    }
}
