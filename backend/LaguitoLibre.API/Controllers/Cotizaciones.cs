using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features;

/* ------------------------------------------------------------------ */
/* Estados y DTOs                                                      */
/* ------------------------------------------------------------------ */

public static class EstadosCotizacion
{
    public const string Pendiente = "Pendiente";
    public const string Respondida = "Respondida";
    public const string Aceptada = "Aceptada";
    public const string Cancelada = "Cancelada";
    public const string Vencida = "Vencida";
}

// Tipo: "producto" o "servicio". La cantidad no se guarda (no hay columna).
public record ItemSolicitudDto(string Tipo, int Id);

public record SolicitarCotizacionDto(List<ItemSolicitudDto> Items);

public record ResponderCotizacionDto(int Precio, int ValidezDias);

public record ItemCotizacionDto(string Tipo, int Id, string Nombre);

public record CotizacionDto(
    int Id,
    string Estado,
    DateOnly Fecha,
    DateOnly Validez,
    int? Precio,            // null mientras esté Pendiente
    DateOnly? FechaUltimoAjuste,
    string ClienteId,
    string ClienteNombre,
    string EmprendedorId,
    List<ItemCotizacionDto> Items);

public static class CotizacionExtensions
{
    // Carga lo necesario para armar el DTO. Split query evita multiplicar filas.
    public static IQueryable<Cotizacion> ConDetalle(this IQueryable<Cotizacion> q) =>
        q.Include(c => c.Producto)
         .Include(c => c.Servicio)
         .Include(c => c.Cliente).ThenInclude(cl => cl.Usuario)
         .AsSplitQuery();

    public static CotizacionDto ADto(this Cotizacion c)
    {
        var items = c.Producto
            .Select(p => new ItemCotizacionDto("producto", p.Idbien, p.Nombre))
            .Concat(c.Servicio.Select(s => new ItemCotizacionDto("servicio", s.Idbien, s.Nombre)))
            .ToList();

        var emprendedor = c.Producto.Select(p => p.EmprendedorId)
            .Concat(c.Servicio.Select(s => s.EmprendedorId))
            .FirstOrDefault() ?? "";

        var usuario = c.Cliente.Usuario;
        var nombre = $"{usuario.Nombre1} {usuario.Apellido1}".Trim();

        return new CotizacionDto(
            c.Idcotizacion,
            c.Estado,
            c.Fecha,
            c.Validez,
            c.Estado == EstadosCotizacion.Pendiente ? null : c.Precio,
            c.FechaUltimoAjuste,
            c.ClienteId,
            nombre,
            emprendedor,
            items);
    }
}

/* ------------------------------------------------------------------ */
/* Cliente: solicitar, listar, detalle, aceptar, cancelar              */
/* ------------------------------------------------------------------ */

[ApiController]
[Route("api/cotizaciones")]
[Authorize(Roles = Roles.Cliente)]
public class CotizacionesController(AppDbContext db, IConfiguration config) : ControllerBase
{
    private Task<Cotizacion?> Buscar(int id, string run, CancellationToken ct) =>
        db.Cotizacion.ConDetalle()
            .FirstOrDefaultAsync(c => c.Idcotizacion == id && c.ClienteId == run, ct);

    // POST /api/cotizaciones
    // Si los ítems son de varios emprendedores, se crea una cotización por cada uno.
    [HttpPost]
    public async Task<ActionResult<List<CotizacionDto>>> Solicitar(
        SolicitarCotizacionDto dto, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        if (dto.Items is null || dto.Items.Count == 0)
            return BadRequest(new { error = "Agrega al menos un producto o servicio." });
        if (dto.Items.Count > 50)
            return BadRequest(new { error = "Una solicitud puede tener hasta 50 ítems." });

        var items = dto.Items
            .Select(i => (Tipo: i.Tipo?.Trim().ToLowerInvariant(), i.Id))
            .ToList();

        if (items.Any(i => i.Tipo is not ("producto" or "servicio")))
            return BadRequest(new { error = "El tipo de cada ítem debe ser 'producto' o 'servicio'." });

        if (!await db.Cliente.AnyAsync(c => c.UsuarioId == run, ct))
            return Forbid();

        var idsProducto = items.Where(i => i.Tipo == "producto").Select(i => i.Id).Distinct().ToList();
        var idsServicio = items.Where(i => i.Tipo == "servicio").Select(i => i.Id).Distinct().ToList();

        var productos = await db.Producto
            .Where(p => idsProducto.Contains(p.Idbien) && p.Activo).ToListAsync(ct);
        var servicios = await db.Servicio
            .Where(s => idsServicio.Contains(s.Idbien) && s.Activo).ToListAsync(ct);

        if (productos.Count != idsProducto.Count || servicios.Count != idsServicio.Count)
            return BadRequest(new { error = "Alguno de los productos o servicios no existe o no está disponible." });

        var hoy = Fechas.Hoy();
        var diasRespuesta = config.GetValue("Cotizaciones:DiasRespuesta", 7);

        var emprendedores = productos.Select(p => p.EmprendedorId)
            .Concat(servicios.Select(s => s.EmprendedorId))
            .Distinct()
            .ToList();

        var nuevas = new List<Cotizacion>();
        foreach (var emprendedor in emprendedores)
        {
            // Precio 0 y validez provisoria: el emprendedor los define al responder.
            var cotizacion = new Cotizacion
            {
                ClienteId = run,
                Estado = EstadosCotizacion.Pendiente,
                Fecha = hoy,
                Validez = hoy.AddDays(diasRespuesta),
                Precio = 0,
            };

            foreach (var p in productos.Where(p => p.EmprendedorId == emprendedor))
                cotizacion.Producto.Add(p);
            foreach (var s in servicios.Where(s => s.EmprendedorId == emprendedor))
                cotizacion.Servicio.Add(s);

            nuevas.Add(cotizacion);
        }

        db.Cotizacion.AddRange(nuevas);
        await db.SaveChangesAsync(ct);

        var ids = nuevas.Select(c => c.Idcotizacion).ToList();
        var creadas = await db.Cotizacion.ConDetalle()
            .Where(c => ids.Contains(c.Idcotizacion)).ToListAsync(ct);

        return StatusCode(StatusCodes.Status201Created, creadas.Select(c => c.ADto()).ToList());
    }

    // GET /api/cotizaciones?estado=Pendiente
    [HttpGet]
    public async Task<ActionResult<List<CotizacionDto>>> Listar(
        [FromQuery] string? estado, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var consulta = db.Cotizacion.ConDetalle().Where(c => c.ClienteId == run);
        if (!string.IsNullOrWhiteSpace(estado))
            consulta = consulta.Where(c => c.Estado == estado);

        var lista = await consulta
            .OrderByDescending(c => c.Fecha)
            .ThenByDescending(c => c.Idcotizacion)
            .ToListAsync(ct);

        return lista.Select(c => c.ADto()).ToList();
    }

    // GET /api/cotizaciones/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<CotizacionDto>> Obtener(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var cotizacion = await Buscar(id, run, ct);
        return cotizacion is null ? NotFound() : cotizacion.ADto();
    }

    // POST /api/cotizaciones/5/aceptar
    [HttpPost("{id:int}/aceptar")]
    public async Task<ActionResult<CotizacionDto>> Aceptar(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var cotizacion = await Buscar(id, run, ct);
        if (cotizacion is null) return NotFound();

        if (cotizacion.Estado != EstadosCotizacion.Respondida)
            return Conflict(new { error = $"Solo se puede aceptar una cotización respondida (estado actual: {cotizacion.Estado})." });

        if (cotizacion.Validez < Fechas.Hoy())
        {
            cotizacion.Estado = EstadosCotizacion.Vencida;
            await db.SaveChangesAsync(ct);
            return Conflict(new { error = "La cotización venció y ya no se puede aceptar." });
        }

        cotizacion.Estado = EstadosCotizacion.Aceptada;
        await db.SaveChangesAsync(ct);
        return cotizacion.ADto();
    }

    // POST /api/cotizaciones/5/cancelar
    [HttpPost("{id:int}/cancelar")]
    public async Task<ActionResult<CotizacionDto>> Cancelar(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var cotizacion = await Buscar(id, run, ct);
        if (cotizacion is null) return NotFound();

        if (cotizacion.Estado is not (EstadosCotizacion.Pendiente or EstadosCotizacion.Respondida))
            return Conflict(new { error = $"No se puede cancelar una cotización {cotizacion.Estado.ToLowerInvariant()}." });

        cotizacion.Estado = EstadosCotizacion.Cancelada;
        await db.SaveChangesAsync(ct);
        return cotizacion.ADto();
    }
}

/* ------------------------------------------------------------------ */
/* Emprendedor: recibidas, detalle, responder, rechazar                */
/* ------------------------------------------------------------------ */

[ApiController]
[Route("api/cotizaciones-recibidas")]
[Authorize(Roles = Roles.Emprendedor)]
public class CotizacionesRecibidasController(AppDbContext db) : ControllerBase
{
    // Una cotización es del emprendedor si contiene bienes suyos.
    private IQueryable<Cotizacion> Mias(string run) =>
        db.Cotizacion.ConDetalle().Where(c =>
            c.Producto.Any(p => p.EmprendedorId == run) ||
            c.Servicio.Any(s => s.EmprendedorId == run));

    // GET /api/cotizaciones-recibidas?estado=Pendiente
    [HttpGet]
    public async Task<ActionResult<List<CotizacionDto>>> Listar(
        [FromQuery] string? estado, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var consulta = Mias(run);
        if (!string.IsNullOrWhiteSpace(estado))
            consulta = consulta.Where(c => c.Estado == estado);

        var lista = await consulta
            .OrderByDescending(c => c.Fecha)
            .ThenByDescending(c => c.Idcotizacion)
            .ToListAsync(ct);

        return lista.Select(c => c.ADto()).ToList();
    }

    // GET /api/cotizaciones-recibidas/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<CotizacionDto>> Obtener(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var cotizacion = await Mias(run).FirstOrDefaultAsync(c => c.Idcotizacion == id, ct);
        return cotizacion is null ? NotFound() : cotizacion.ADto();
    }

    // POST /api/cotizaciones-recibidas/5/responder   { "precio": 45000, "validezDias": 10 }
    // También sirve para ajustar el precio mientras el cliente no acepte.
    [HttpPost("{id:int}/responder")]
    public async Task<ActionResult<CotizacionDto>> Responder(
        int id, ResponderCotizacionDto dto, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        if (dto.Precio < 1 || dto.Precio > 2_000_000_000)
            return BadRequest(new { error = "El precio debe ser un entero mayor que cero." });
        if (dto.ValidezDias < 1 || dto.ValidezDias > 90)
            return BadRequest(new { error = "La validez debe estar entre 1 y 90 días." });

        var cotizacion = await Mias(run).FirstOrDefaultAsync(c => c.Idcotizacion == id, ct);
        if (cotizacion is null) return NotFound();

        if (cotizacion.Estado is not (EstadosCotizacion.Pendiente or EstadosCotizacion.Respondida))
            return Conflict(new { error = $"No se puede responder una cotización {cotizacion.Estado.ToLowerInvariant()}." });

        var hoy = Fechas.Hoy();
        if (cotizacion.Validez < hoy)
        {
            cotizacion.Estado = EstadosCotizacion.Vencida;
            await db.SaveChangesAsync(ct);
            return Conflict(new { error = "La cotización venció y ya no se puede responder." });
        }

        cotizacion.Estado = EstadosCotizacion.Respondida;
        cotizacion.Precio = dto.Precio;
        cotizacion.Validez = hoy.AddDays(dto.ValidezDias);
        cotizacion.FechaUltimoAjuste = hoy;

        await db.SaveChangesAsync(ct);
        return cotizacion.ADto();
    }

    // POST /api/cotizaciones-recibidas/5/rechazar
    [HttpPost("{id:int}/rechazar")]
    public async Task<ActionResult<CotizacionDto>> Rechazar(int id, CancellationToken ct)
    {
        var run = User.Run();
        if (run is null) return Unauthorized();

        var cotizacion = await Mias(run).FirstOrDefaultAsync(c => c.Idcotizacion == id, ct);
        if (cotizacion is null) return NotFound();

        if (cotizacion.Estado is not (EstadosCotizacion.Pendiente or EstadosCotizacion.Respondida))
            return Conflict(new { error = $"No se puede rechazar una cotización {cotizacion.Estado.ToLowerInvariant()}." });

        cotizacion.Estado = EstadosCotizacion.Cancelada;
        await db.SaveChangesAsync(ct);
        return cotizacion.ADto();
    }
}

/* ------------------------------------------------------------------ */
/* Tarea automática: ciclo de vida                                     */
/* ------------------------------------------------------------------ */

// Cada cierto tiempo marca como "Vencida" toda cotización Pendiente o Respondida
// cuya fecha de validez ya pasó.
// Configurable en appsettings: Cotizaciones:IntervaloMinutos (por defecto 60).
public class CotizacionesVencimientoService(
    IServiceScopeFactory scopes,
    IConfiguration config,
    ILogger<CotizacionesVencimientoService> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var minutos = Math.Max(1, config.GetValue("Cotizaciones:IntervaloMinutos", 60));
        using var temporizador = new PeriodicTimer(TimeSpan.FromMinutes(minutos));

        try
        {
            do
            {
                await VencerAsync(stoppingToken);
            }
            while (await temporizador.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException)
        {
            // Apagado normal de la aplicación.
        }
    }

    private async Task VencerAsync(CancellationToken ct)
    {
        try
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var hoy = Fechas.Hoy();

            var vencidas = await db.Cotizacion
                .Where(c => (c.Estado == EstadosCotizacion.Pendiente || c.Estado == EstadosCotizacion.Respondida)
                            && c.Validez < hoy)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.Estado, EstadosCotizacion.Vencida), ct);

            if (vencidas > 0)
                log.LogInformation("Cotizaciones vencidas automáticamente: {Cantidad}", vencidas);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            // Un error puntual no debe detener la tarea: se reintenta en el próximo ciclo.
            log.LogError(ex, "Falló la tarea de vencimiento de cotizaciones.");
        }
    }
}
