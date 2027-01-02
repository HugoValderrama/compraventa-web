using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features;

/* ------------------------------------------------------------------ */
/* Estados y DTOs                                                      */
/* ------------------------------------------------------------------ */

// Son exactamente los que permite el CHECK de la tabla Devolucion.
public static class EstadosDevolucion
{
    public const string Pendiente = "Pendiente";
    public const string Aprobada = "Aprobada";
    public const string Rechazada = "Rechazada";
}

public record SolicitarDevolucionDto(int VentaId, int ProductoId, int Cantidad, string Motivo);

public record ActualizarDevolucionDto(int Cantidad, string Motivo);

// Si no se envía monto, se aprueba el que se calculó al solicitar.
public record AprobarDevolucionDto(int? MontoReembolso);

public record DevolucionDto(
    int Id,
    string Estado,
    string Motivo,
    int Cantidad,
    int MontoReembolso,
    int VentaId,
    int ProductoId,
    string ProductoNombre,
    DateOnly Fecha,
    string ClienteId,
    string ClienteNombre);

public static class DevolucionExtensions
{
    // El cliente de una devolución se obtiene a través de su venta.
    public static IQueryable<Devolucion> ConDetalle(this IQueryable<Devolucion> q) =>
        q.Include(d => d.Devuelve).ThenInclude(v => v.Producto)
         .Include(d => d.Devuelve).ThenInclude(v => v.Venta)
            .ThenInclude(ve => ve.Cliente).ThenInclude(c => c.Usuario)
         .AsSplitQuery();

    public static DevolucionDto ADto(this Devolucion d)
    {
        var v = d.Devuelve.First();
        var usuario = v.Venta.Cliente.Usuario;

        return new DevolucionDto(
            d.Iddevolucion,
            d.Estado,
            d.Motivo,
            d.Cantidad,
            d.Montoreembolso,
            v.VentaId,
            v.ProductoId,
            v.Producto.Nombre,
            v.Fecha,
            v.Venta.ClienteId,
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
    // POST /api/devoluciones
    // { "ventaId": 1, "productoId": 3, "cantidad": 1, "motivo": "Llegó roto" }
    [HttpPost]
    public async Task<ActionResult<DevolucionDto>> Solicitar(
        SolicitarDevolucionDto dto, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var motivo = dto.Motivo?.Trim() ?? "";
        if (motivo.Length == 0)
            return BadRequest(new { error = "Indica el motivo de la devolución." });
        if (motivo.Length > 150)
            return BadRequest(new { error = "El motivo puede tener hasta 150 caracteres." });
        if (dto.Cantidad < 1)
            return BadRequest(new { error = "La cantidad debe ser al menos 1." });

        // La venta debe ser de este cliente y estar pagada.
        var venta = await db.Venta.FirstOrDefaultAsync(
            v => v.Idventa == dto.VentaId && v.ClienteId == run, ct);
        if (venta is null)
            return NotFound(new { error = "No encontramos esa compra." });
        if (venta.Estadopago != EstadosVenta.Pagada)
            return Conflict(new { error = "Solo se pueden devolver compras pagadas." });

        var plazoDias = config.GetValue("Devoluciones:PlazoDias", 10);
        if (venta.Fechaventa.AddDays(plazoDias) < DateTime.Now)
            return Conflict(new { error = $"Pasó el plazo de {plazoDias} días para pedir la devolución." });

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM venta WHERE idventa = {dto.VentaId} FOR UPDATE", ct);
        // El producto puede estar en varias filas de la compra (por variantes).
        var filas = await db.Compra
            .Where(c => c.VentaId == dto.VentaId && c.ProductoId == dto.ProductoId)
            .ToListAsync(ct);
        if (filas.Count == 0)
            return NotFound(new { error = "Ese producto no es parte de la compra." });

        var comprada = filas.Sum(c => c.Cantidad);
        var yaDevuelta = await db.Devuelve
            .Where(v => v.VentaId == dto.VentaId
                        && v.ProductoId == dto.ProductoId
                        && v.Devolucion.Estado != EstadosDevolucion.Rechazada)
            .SumAsync(v => (int?)v.Devolucion.Cantidad, ct) ?? 0;

        var disponible = comprada - yaDevuelta;
        if (dto.Cantidad > disponible)
            return Conflict(new { error = $"Solo puedes devolver hasta {disponible} unidad(es) de este producto." });

        // Reembolso = precio pagado por unidad x cantidad (promedio si hubo variantes con distinto precio).
        var totalPagado = filas.Sum(c => (long)c.Cantidad * c.Preciounitario);
        var precioPromedio = totalPagado / comprada;
        var monto = precioPromedio * dto.Cantidad;

        var devolucion = new Devolucion
        {
            Motivo = motivo,
            Estado = EstadosDevolucion.Pendiente,
            Cantidad = dto.Cantidad,
            Montoreembolso = (int)monto,
        };
        devolucion.Devuelve.Add(new Devuelve
        {
            ProductoId = dto.ProductoId,
            VentaId = dto.VentaId,
            Fecha = Fechas.Hoy(),
        });

        db.Devolucion.Add(devolucion);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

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
            .Where(d => d.Devuelve.Any(v => v.Venta.ClienteId == run))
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
            .FirstOrDefaultAsync(d => d.Iddevolucion == id && d.Devuelve.Any(v => v.Venta.ClienteId == run), ct);

        return devolucion is null ? NotFound() : devolucion.ADto();
    }

    private Task<Devolucion?> BuscarPropia(int id, string run, CancellationToken ct) =>
        db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id && d.Devuelve.Any(v => v.Venta.ClienteId == run), ct);

    // PUT /api/devoluciones/5
    // { "cantidad": 2, "motivo": "Llegó con otro color" }
    // Corrige la cantidad o el motivo. Solo mientras esté "Pendiente".
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(int id, ActualizarDevolucionDto dto, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM devolucion WHERE iddevolucion = {id} FOR UPDATE", ct);
        var run = User.Run();
        if (run is null) return Unauthorized(RespuestaApi.Fallo("Debes iniciar sesión."));

        var errores = new List<string>();
        var motivo = dto.Motivo?.Trim() ?? "";
        if (motivo.Length == 0) errores.Add("motivo: indica el motivo de la devolución.");
        else if (motivo.Length > 150) errores.Add("motivo: puede tener hasta 150 caracteres.");
        if (dto.Cantidad < 1) errores.Add("cantidad: debe ser al menos 1.");
        if (errores.Count > 0)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", errores.ToArray()));

        var devolucion = await BuscarPropia(id, run, ct);
        if (devolucion is null)
            return NotFound(RespuestaApi.Fallo("Devolución no encontrada."));

        if (devolucion.Estado != EstadosDevolucion.Pendiente)
            return Conflict(RespuestaApi.Fallo(
                "Solo se puede modificar una devolución pendiente.",
                $"estado: la devolución ya fue {devolucion.Estado.ToLowerInvariant()}."));

        var fila = devolucion.Devuelve.First();

        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM venta WHERE idventa = {fila.VentaId} FOR UPDATE", ct);
        var filas = await db.Compra
            .Where(c => c.VentaId == fila.VentaId && c.ProductoId == fila.ProductoId)
            .ToListAsync(ct);
        var comprada = filas.Sum(c => c.Cantidad);
        if (comprada == 0)
            return NotFound(RespuestaApi.Fallo("Ese producto ya no es parte de la compra."));

        // Cuenta las otras devoluciones de este producto, sin contar la que se está editando.
        var yaDevuelta = await db.Devuelve
            .Where(v => v.VentaId == fila.VentaId
                        && v.ProductoId == fila.ProductoId
                        && v.Devolucion.Iddevolucion != id
                        && v.Devolucion.Estado != EstadosDevolucion.Rechazada)
            .SumAsync(v => (int?)v.Devolucion.Cantidad, ct) ?? 0;

        var disponible = comprada - yaDevuelta;
        if (dto.Cantidad > disponible)
            return Conflict(RespuestaApi.Fallo(
                "La cantidad supera lo que se puede devolver.",
                $"cantidad: solo puedes devolver hasta {disponible} unidad(es) de este producto."));

        var totalPagado = filas.Sum(c => (long)c.Cantidad * c.Preciounitario);
        var monto = totalPagado / comprada * dto.Cantidad;

        devolucion.Motivo = motivo;
        devolucion.Cantidad = dto.Cantidad;
        devolucion.Montoreembolso = (int)monto;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return Ok(RespuestaApi.Exito("Devolución actualizada.", devolucion.ADto()));
    }

    // DELETE /api/devoluciones/5
    // Retira la solicitud. Solo mientras esté "Pendiente".
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM devolucion WHERE iddevolucion = {id} FOR UPDATE", ct);
        var run = User.Run();
        if (run is null) return Unauthorized(RespuestaApi.Fallo("Debes iniciar sesión."));

        var devolucion = await BuscarPropia(id, run, ct);
        if (devolucion is null)
            return NotFound(RespuestaApi.Fallo("Devolución no encontrada."));

        if (devolucion.Estado != EstadosDevolucion.Pendiente)
            return Conflict(RespuestaApi.Fallo(
                "Solo se puede retirar una devolución pendiente.",
                $"estado: la devolución ya fue {devolucion.Estado.ToLowerInvariant()}."));

        db.RemoveRange(devolucion.Devuelve);
        db.Remove(devolucion);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return NoContent();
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
    // GET /api/admin/devoluciones?estado=pendiente|aprobada|rechazada
    [HttpGet]
    public async Task<ActionResult<List<DevolucionDto>>> Listar(
        [FromQuery] string? estado, CancellationToken ct)
    {
        var consulta = db.Devolucion.ConDetalle();

        consulta = estado?.Trim().ToLowerInvariant() switch
        {
            "pendiente" or "solicitada" => consulta.Where(d => d.Estado == EstadosDevolucion.Pendiente),
            "aprobada" => consulta.Where(d => d.Estado == EstadosDevolucion.Aprobada),
            "rechazada" => consulta.Where(d => d.Estado == EstadosDevolucion.Rechazada),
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

    // POST /api/admin/devoluciones/5/aprobar
    // Sin cuerpo: se aprueba el monto calculado. Con { "montoReembolso": 3000 }: se cambia el monto
    // (entre 1 y el total de la venta).
    [HttpPost("{id:int}/aprobar")]
    public async Task<ActionResult<DevolucionDto>> Aprobar(
        int id,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] AprobarDevolucionDto? dto,
        CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM devolucion WHERE iddevolucion = {id} FOR UPDATE", ct);
        var devolucion = await db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id, ct);
        if (devolucion is null) return NotFound();

        if (devolucion.Estado != EstadosDevolucion.Pendiente)
            return Conflict(new { error = $"La devolución ya fue resuelta ({devolucion.Estado.ToLowerInvariant()})." });

        if (dto?.MontoReembolso is { } monto)
        {
            var totalVenta = devolucion.Devuelve.First().Venta.Totalconiva;
            if (monto < 1 || monto > totalVenta)
                return BadRequest(new { error = $"El monto debe estar entre 1 y el total de la venta ({totalVenta})." });

            devolucion.Montoreembolso = monto;
        }

        devolucion.Estado = EstadosDevolucion.Aprobada;

        // El trigger no repone al aprobar: se hace aquí, con suma atómica
        var devuelto = devolucion.Devuelve.First();
        var variantes = await db.Compra
            .Where(c => c.VentaId == devuelto.VentaId && c.ProductoId == devuelto.ProductoId)
            .Select(c => c.VarianteId).Distinct().ToListAsync(ct);
        var variante = variantes.Count == 1 ? variantes[0] : null;
        var filaId = await db.Contiene
            .Where(c => c.ProductoId == devuelto.ProductoId && (variante == null || c.VarianteId == variante))
            .OrderBy(c => c.Idcontiene)
            .Select(c => (int?)c.Idcontiene)
            .FirstOrDefaultAsync(ct);
        if (filaId != null)
            await db.Contiene.Where(c => c.Idcontiene == filaId)
                .ExecuteUpdateAsync(x => x.SetProperty(c => c.Stock, c => c.Stock + devolucion.Cantidad), ct);

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return devolucion.ADto();
    }

    // POST /api/admin/devoluciones/5/rechazar
    [HttpPost("{id:int}/rechazar")]
    public async Task<ActionResult<DevolucionDto>> Rechazar(int id, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM devolucion WHERE iddevolucion = {id} FOR UPDATE", ct);
        var devolucion = await db.Devolucion.ConDetalle()
            .FirstOrDefaultAsync(d => d.Iddevolucion == id, ct);
        if (devolucion is null) return NotFound();

        if (devolucion.Estado != EstadosDevolucion.Pendiente)
            return Conflict(new { error = $"La devolución ya fue resuelta ({devolucion.Estado.ToLowerInvariant()})." });

        devolucion.Estado = EstadosDevolucion.Rechazada;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return devolucion.ADto();
    }
}
