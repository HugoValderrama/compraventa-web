using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features;

/* ------------------------------------------------------------------ */
/* Estados y DTOs                                                      */
/* ------------------------------------------------------------------ */

// Son exactamente los que permite el CHECK de la tabla Cotizacion.
public static class EstadosCotizacion
{
    public const string Solicitada = "Solicitada";
    public const string Respondida = "Respondida";
    public const string Aceptada = "Aceptada por el cliente";
    public const string Expirada = "Expirada";
}

// Tipo: "producto" o "servicio".
public record ItemSolicitudDto(string Tipo, int Id, int Cantidad = 1);

public record SolicitarCotizacionDto(List<ItemSolicitudDto> Items);

// Nueva cantidad de ítems que ya están en la cotización.
public record ActualizarCotizacionDto(List<ItemSolicitudDto> Items);

public record ItemPrecioDto(string Tipo, int Id, int PrecioUnitario);

// Items es opcional: si no se envía, se confirman los precios actuales.
public record ResponderCotizacionDto(List<ItemPrecioDto>? Items, int ValidezDias);

public record ItemCotizacionDto(string Tipo, int Id, string Nombre, int Cantidad, int PrecioUnitario);

public record CotizacionDto(
    int Id,
    string Estado,
    DateOnly Fecha,
    DateOnly Validez,
    int Precio,             // mientras esté "Solicitada" es un valor estimado con los precios del catálogo
    DateOnly? FechaUltimoAjuste,
    string ClienteId,
    string ClienteNombre,
    string EmprendedorId,
    string EmprendedorNombre,
    List<ItemCotizacionDto> Items);

public static class CotizacionExtensions
{
    // Carga lo necesario para armar el DTO. Split query evita multiplicar filas.
    public static IQueryable<Cotizacion> ConDetalle(this IQueryable<Cotizacion> q) =>
        q.Include(c => c.Cotiza).ThenInclude(i => i.Producto)
         .Include(c => c.Presupuesta).ThenInclude(i => i.Servicio)
         .Include(c => c.Cliente).ThenInclude(cl => cl.Usuario)
         .Include(c => c.Emprendedor).ThenInclude(e => e.Usuario)
         .AsSplitQuery();

    private static string NombreDe(Usuario u) => $"{u.Nombre1} {u.Apellido1}".Trim();

    public static CotizacionDto ADto(this Cotizacion c)
    {
        var items = c.Cotiza
            .Select(i => new ItemCotizacionDto("producto", i.ProductoId, i.Producto.Nombre, i.Cantidad, i.Preciounitario))
            .Concat(c.Presupuesta.Select(i =>
                new ItemCotizacionDto("servicio", i.ServicioId, i.Servicio.Nombre, i.Cantidad, i.Preciounitario)))
            .ToList();

        return new CotizacionDto(
            c.Idcotizacion,
            c.Estado,
            c.Fecha,
            c.Validez,
            c.Precio,
            c.FechaUltimoAjuste,
            c.ClienteId,
            NombreDe(c.Cliente.Usuario),
            c.EmprendedorId,
            NombreDe(c.Emprendedor.Usuario),
            items);
    }
}

/* ------------------------------------------------------------------ */
/* Cliente: solicitar, listar, detalle, aceptar                        */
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
    // { "items": [ { "tipo": "producto", "id": 3, "cantidad": 2 } ] }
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
            .Select(i => (Tipo: i.Tipo?.Trim().ToLowerInvariant(), i.Id, i.Cantidad))
            .ToList();

        if (items.Any(i => i.Tipo is not ("producto" or "servicio")))
            return BadRequest(new { error = "El tipo de cada ítem debe ser 'producto' o 'servicio'." });
        if (items.Any(i => i.Cantidad < 1 || i.Cantidad > 1000))
            return BadRequest(new { error = "La cantidad de cada ítem debe estar entre 1 y 1000." });

        if (!await db.Cliente.AnyAsync(c => c.UsuarioId == run, ct))
            return Forbid();

        // Si un ítem viene repetido, se suman sus cantidades.
        var cantidadProducto = items.Where(i => i.Tipo == "producto")
            .GroupBy(i => i.Id).ToDictionary(g => g.Key, g => g.Sum(i => i.Cantidad));
        var cantidadServicio = items.Where(i => i.Tipo == "servicio")
            .GroupBy(i => i.Id).ToDictionary(g => g.Key, g => g.Sum(i => i.Cantidad));

        var idsProducto = cantidadProducto.Keys.ToList();
        var idsServicio = cantidadServicio.Keys.ToList();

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
        var totales = new Dictionary<Cotizacion, int>();
        foreach (var emprendedor in emprendedores)
        {
            // Validez provisoria: el emprendedor debe responder antes de esa fecha.
            var cotizacion = new Cotizacion
            {
                EmprendedorId = emprendedor,
                ClienteId = run,
                Estado = EstadosCotizacion.Solicitada,
                Fecha = hoy,
                Validez = hoy.AddDays(diasRespuesta),
            };

            long total = 0;

            foreach (var p in productos.Where(p => p.EmprendedorId == emprendedor))
            {
                var cantidad = cantidadProducto[p.Idbien];
                cotizacion.Cotiza.Add(new Cotiza
                {
                    ProductoId = p.Idbien,
                    Cantidad = cantidad,
                    Preciounitario = p.Precio,
                });
                total += (long)cantidad * p.Precio;
            }

            foreach (var s in servicios.Where(s => s.EmprendedorId == emprendedor))
            {
                var cantidad = cantidadServicio[s.Idbien];
                cotizacion.Presupuesta.Add(new Presupuesta
                {
                    ServicioId = s.Idbien,
                    Cantidad = cantidad,
                    Preciounitario = s.Precio,
                });
                total += (long)cantidad * s.Precio;
            }

            if (total > int.MaxValue)
                return BadRequest(new { error = "El total supera el límite permitido." });

            // Se inserta en 0 porque el trigger trg_aplicar_precio_oferta suma al Precio
            // cada ítem insertado; si ya viniera el total, quedaría duplicado.
            cotizacion.Precio = 0;
            totales[cotizacion] = (int)total;
            nuevas.Add(cotizacion);
        }

        db.Cotizacion.AddRange(nuevas);
        await db.SaveChangesAsync(ct);

        // Se fija el total con los precios realmente guardados en cada ítem.
        foreach (var c in nuevas) c.Precio = totales[c];
        await db.SaveChangesAsync(ct);

        var ids = nuevas.Select(c => c.Idcotizacion).ToList();
        var creadas = await db.Cotizacion.ConDetalle()
            .Where(c => ids.Contains(c.Idcotizacion)).ToListAsync(ct);

        return StatusCode(StatusCodes.Status201Created, creadas.Select(c => c.ADto()).ToList());
    }

    // GET /api/cotizaciones?estado=Respondida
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
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM cotizacion WHERE idcotizacion = {id} FOR UPDATE", ct);
        var run = User.Run();
        if (run is null) return Unauthorized();

        var cotizacion = await Buscar(id, run, ct);
        if (cotizacion is null) return NotFound();

        if (cotizacion.Estado != EstadosCotizacion.Respondida)
            return Conflict(new { error = $"Solo se puede aceptar una cotización respondida (estado actual: {cotizacion.Estado})." });

        if (cotizacion.Validez < Fechas.Hoy())
        {
            cotizacion.Estado = EstadosCotizacion.Expirada;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return Conflict(new { error = "La cotización expiró y ya no se puede aceptar." });
        }

        cotizacion.Estado = EstadosCotizacion.Aceptada;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return cotizacion.ADto();
    }

    // PUT /api/cotizaciones/5
    // { "items": [ { "tipo": "producto", "id": 1, "cantidad": 3 } ] }
    // Cambia la cantidad de ítems que ya están en la cotización. Solo mientras esté "Solicitada".
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(int id, ActualizarCotizacionDto dto, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM cotizacion WHERE idcotizacion = {id} FOR UPDATE", ct);
        var run = User.Run();
        if (run is null) return Unauthorized(RespuestaApi.Fallo("Debes iniciar sesión."));

        if (dto.Items is null || dto.Items.Count == 0)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", "Indica al menos un ítem con su nueva cantidad."));

        var items = dto.Items
            .Select(i => (Tipo: i.Tipo?.Trim().ToLowerInvariant(), i.Id, i.Cantidad))
            .ToList();

        var errores = new List<string>();
        if (items.Any(i => i.Tipo is not ("producto" or "servicio")))
            errores.Add("tipo: cada ítem debe ser 'producto' o 'servicio'.");
        if (items.Any(i => i.Cantidad < 1 || i.Cantidad > 1000))
            errores.Add("cantidad: debe estar entre 1 y 1000.");
        if (items.GroupBy(i => (i.Tipo, i.Id)).Any(g => g.Count() > 1))
            errores.Add("items: hay ítems repetidos.");
        if (errores.Count > 0)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", errores.ToArray()));

        var cotizacion = await Buscar(id, run, ct);
        if (cotizacion is null)
            return NotFound(RespuestaApi.Fallo("Cotización no encontrada."));

        if (cotizacion.Estado != EstadosCotizacion.Solicitada)
            return Conflict(RespuestaApi.Fallo(
                "Solo se puede modificar una cotización en estado Solicitada.",
                $"estado: la cotización está '{cotizacion.Estado}'."));

        foreach (var item in items)
        {
            if (item.Tipo == "producto")
            {
                var fila = cotizacion.Cotiza.FirstOrDefault(c => c.ProductoId == item.Id);
                if (fila is null) errores.Add($"items: el producto {item.Id} no está en esta cotización.");
                else fila.Cantidad = item.Cantidad;
            }
            else
            {
                var fila = cotizacion.Presupuesta.FirstOrDefault(c => c.ServicioId == item.Id);
                if (fila is null) errores.Add($"items: el servicio {item.Id} no está en esta cotización.");
                else fila.Cantidad = item.Cantidad;
            }
        }
        if (errores.Count > 0)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", errores.ToArray()));

        var total = cotizacion.Cotiza.Sum(c => (long)c.Cantidad * c.Preciounitario)
                    + cotizacion.Presupuesta.Sum(c => (long)c.Cantidad * c.Preciounitario);
        if (total > int.MaxValue)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", "cantidad: el total supera el límite permitido."));

        await db.SaveChangesAsync(ct);

        // Se fija el total después, por si un trigger de la base tocó el Precio al guardar los ítems.
        cotizacion.Precio = (int)total;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return Ok(RespuestaApi.Exito("Cotización actualizada.", cotizacion.ADto()));
    }

    // DELETE /api/cotizaciones/5
    // Cancela la solicitud. Solo mientras esté "Solicitada" (nadie la ha respondido aún).
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM cotizacion WHERE idcotizacion = {id} FOR UPDATE", ct);
        var run = User.Run();
        if (run is null) return Unauthorized(RespuestaApi.Fallo("Debes iniciar sesión."));

        var cotizacion = await Buscar(id, run, ct);
        if (cotizacion is null)
            return NotFound(RespuestaApi.Fallo("Cotización no encontrada."));

        if (cotizacion.Estado != EstadosCotizacion.Solicitada)
            return Conflict(RespuestaApi.Fallo(
                "Solo se puede cancelar una cotización en estado Solicitada.",
                $"estado: la cotización está '{cotizacion.Estado}'."));

        db.RemoveRange(cotizacion.Cotiza);
        db.RemoveRange(cotizacion.Presupuesta);
        db.Remove(cotizacion);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return NoContent();
    }
}

/* ------------------------------------------------------------------ */
/* Emprendedor: recibidas, detalle, responder                          */
/* ------------------------------------------------------------------ */

[ApiController]
[Route("api/cotizaciones-recibidas")]
[Authorize(Roles = Roles.Emprendedor)]
public class CotizacionesRecibidasController(AppDbContext db) : ControllerBase
{
    private IQueryable<Cotizacion> Mias(string run) =>
        db.Cotizacion.ConDetalle().Where(c => c.EmprendedorId == run);

    // GET /api/cotizaciones-recibidas?estado=Solicitada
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

    // POST /api/cotizaciones-recibidas/5/responder
    // { "validezDias": 10, "items": [ { "tipo": "producto", "id": 3, "precioUnitario": 4500 } ] }
    // "items" es opcional. También sirve para ajustar precios mientras el cliente no acepte.
    [HttpPost("{id:int}/responder")]
    public async Task<ActionResult<CotizacionDto>> Responder(
        int id, ResponderCotizacionDto dto, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM cotizacion WHERE idcotizacion = {id} FOR UPDATE", ct);
        var run = User.Run();
        if (run is null) return Unauthorized();

        if (dto.ValidezDias < 1 || dto.ValidezDias > 90)
            return BadRequest(new { error = "La validez debe estar entre 1 y 90 días." });

        var cotizacion = await Mias(run).FirstOrDefaultAsync(c => c.Idcotizacion == id, ct);
        if (cotizacion is null) return NotFound();

        if (cotizacion.Estado is not (EstadosCotizacion.Solicitada or EstadosCotizacion.Respondida))
            return Conflict(new { error = $"No se puede responder una cotización en estado '{cotizacion.Estado}'." });

        var hoy = Fechas.Hoy();
        if (cotizacion.Validez < hoy)
        {
            cotizacion.Estado = EstadosCotizacion.Expirada;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return Conflict(new { error = "La cotización expiró y ya no se puede responder." });
        }

        foreach (var ajuste in dto.Items ?? [])
        {
            if (ajuste.PrecioUnitario < 0 || ajuste.PrecioUnitario > 2_000_000_000)
                return BadRequest(new { error = "El precio unitario debe ser un entero válido, desde 0." });

            var tipo = ajuste.Tipo?.Trim().ToLowerInvariant();

            if (tipo == "producto")
            {
                var fila = cotizacion.Cotiza.FirstOrDefault(i => i.ProductoId == ajuste.Id);
                if (fila is null)
                    return BadRequest(new { error = $"El producto {ajuste.Id} no está en esta cotización." });
                fila.Preciounitario = ajuste.PrecioUnitario;
            }
            else if (tipo == "servicio")
            {
                var fila = cotizacion.Presupuesta.FirstOrDefault(i => i.ServicioId == ajuste.Id);
                if (fila is null)
                    return BadRequest(new { error = $"El servicio {ajuste.Id} no está en esta cotización." });
                fila.Preciounitario = ajuste.PrecioUnitario;
            }
            else
            {
                return BadRequest(new { error = "El tipo de cada ítem debe ser 'producto' o 'servicio'." });
            }
        }

        var total = cotizacion.Cotiza.Sum(i => (long)i.Cantidad * i.Preciounitario)
                  + cotizacion.Presupuesta.Sum(i => (long)i.Cantidad * i.Preciounitario);
        if (total > int.MaxValue)
            return BadRequest(new { error = "El total supera el límite permitido." });

        cotizacion.Precio = (int)total;
        cotizacion.Estado = EstadosCotizacion.Respondida;
        cotizacion.Validez = hoy.AddDays(dto.ValidezDias);
        cotizacion.FechaUltimoAjuste = hoy;

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return cotizacion.ADto();
    }

    // PUT /api/cotizaciones-recibidas/5
    // { "validezDias": 10, "items": [ { "tipo": "producto", "id": 1, "precioUnitario": 14000 } ] }
    // Corrige una respuesta ya enviada. Solo mientras esté "Respondida" (el cliente aún no la acepta).
    [HttpPut("{id:int}")]
    public async Task<IActionResult> CorregirRespuesta(int id, ResponderCotizacionDto dto, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT 1 FROM cotizacion WHERE idcotizacion = {id} FOR UPDATE", ct);
        var run = User.Run();
        if (run is null) return Unauthorized(RespuestaApi.Fallo("Debes iniciar sesión."));

        var errores = new List<string>();
        if (dto.ValidezDias < 1 || dto.ValidezDias > 90)
            errores.Add("validezDias: debe estar entre 1 y 90 días.");
        foreach (var a in dto.Items ?? [])
        {
            if (a.PrecioUnitario < 0 || a.PrecioUnitario > 2_000_000_000)
                errores.Add($"precioUnitario: el precio del ítem {a.Id} debe ser un entero desde 0.");
            if (a.Tipo?.Trim().ToLowerInvariant() is not ("producto" or "servicio"))
                errores.Add("tipo: cada ítem debe ser 'producto' o 'servicio'.");
        }
        if (errores.Count > 0)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", errores.ToArray()));

        var cotizacion = await Mias(run).FirstOrDefaultAsync(c => c.Idcotizacion == id, ct);
        if (cotizacion is null)
            return NotFound(RespuestaApi.Fallo("Cotización no encontrada."));

        if (cotizacion.Estado != EstadosCotizacion.Respondida)
            return Conflict(RespuestaApi.Fallo(
                "Solo se puede corregir una respuesta ya enviada (estado Respondida).",
                $"estado: la cotización está '{cotizacion.Estado}'."));

        var hoy = Fechas.Hoy();
        if (cotizacion.Validez < hoy)
        {
            cotizacion.Estado = EstadosCotizacion.Expirada;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            return Conflict(RespuestaApi.Fallo("La cotización expiró y ya no se puede corregir."));
        }

        foreach (var ajuste in dto.Items ?? [])
        {
            if (ajuste.Tipo!.Trim().ToLowerInvariant() == "producto")
            {
                var fila = cotizacion.Cotiza.FirstOrDefault(i => i.ProductoId == ajuste.Id);
                if (fila is null) errores.Add($"items: el producto {ajuste.Id} no está en esta cotización.");
                else fila.Preciounitario = ajuste.PrecioUnitario;
            }
            else
            {
                var fila = cotizacion.Presupuesta.FirstOrDefault(i => i.ServicioId == ajuste.Id);
                if (fila is null) errores.Add($"items: el servicio {ajuste.Id} no está en esta cotización.");
                else fila.Preciounitario = ajuste.PrecioUnitario;
            }
        }
        if (errores.Count > 0)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", errores.ToArray()));

        var total = cotizacion.Cotiza.Sum(i => (long)i.Cantidad * i.Preciounitario)
                  + cotizacion.Presupuesta.Sum(i => (long)i.Cantidad * i.Preciounitario);
        if (total > int.MaxValue)
            return BadRequest(RespuestaApi.Fallo("Datos inválidos.", "precioUnitario: el total supera el límite permitido."));

        cotizacion.Precio = (int)total;
        cotizacion.Validez = hoy.AddDays(dto.ValidezDias);
        cotizacion.FechaUltimoAjuste = hoy;

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(RespuestaApi.Exito("Respuesta corregida.", cotizacion.ADto()));
    }
}

/* ------------------------------------------------------------------ */
/* Tarea automática: ciclo de vida                                     */
/* ------------------------------------------------------------------ */

// Cada cierto tiempo marca como "Expirada" toda cotización Solicitada o Respondida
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

            var expiradas = await db.Cotizacion
                .Where(c => (c.Estado == EstadosCotizacion.Solicitada || c.Estado == EstadosCotizacion.Respondida)
                            && c.Validez < hoy)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.Estado, EstadosCotizacion.Expirada), ct);

            if (expiradas > 0)
                log.LogInformation("Cotizaciones expiradas automáticamente: {Cantidad}", expiradas);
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
