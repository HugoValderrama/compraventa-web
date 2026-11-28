using System.Globalization;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features;

/* ------------------------------------------------------------------ */
/* DTOs                                                                */
/* ------------------------------------------------------------------ */

public record PuntoSerieDto(DateOnly Dia, int Ventas, long Monto);

public record TopBienDto(int Id, string Nombre, int Cantidad);

public record VentasResumenDto(int Cantidad, long MontoTotal, long Promedio, Dictionary<string, int> PorEstadoPago);

public record UsuariosResumenDto(int Clientes, int Emprendedores, int NuevosEnElPeriodo);

public record CatalogoResumenDto(int ProductosActivos, int ServiciosActivos);

public record DevolucionesResumenDto(int Solicitadas, int Aprobadas, int Rechazadas, long MontoReembolsado);

public record CalificacionesResumenDto(int Total, double? Promedio);

public record DashboardDto(
    DateOnly Desde,
    DateOnly Hasta,
    VentasResumenDto Ventas,
    UsuariosResumenDto Usuarios,
    CatalogoResumenDto Catalogo,
    Dictionary<string, int> CotizacionesPorEstado,
    DevolucionesResumenDto Devoluciones,
    CalificacionesResumenDto Calificaciones,
    List<PuntoSerieDto> VentasPorDia,
    List<TopBienDto> TopProductos,
    List<TopBienDto> TopServicios);

public record ResumenLinea(string Etiqueta, string Valor);

// Un reporte genérico: sirve igual para mostrarlo en JSON o armar su PDF.
public record ReporteTabular(
    string Titulo,
    string Subtitulo,
    string[] Columnas,
    List<string[]> Filas,
    List<ResumenLinea> Resumen);

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

public static class Formato
{
    // Sin depender de la cultura del sistema: $23.490
    public static string Pesos(long n) =>
        "$" + n.ToString("N0", CultureInfo.InvariantCulture).Replace(",", ".");

    public static string Fecha(DateOnly d) =>
        d.ToString("dd-MM-yyyy", CultureInfo.InvariantCulture);

    public static string Fecha(DateTime? d) =>
        d?.ToString("dd-MM-yyyy HH:mm", CultureInfo.InvariantCulture) ?? "";
}

public static class Rango
{
    // Por defecto: los últimos 30 días.
    public static (DateOnly Desde, DateOnly Hasta, string? Error) Resolver(DateOnly? desde, DateOnly? hasta)
    {
        var h = hasta ?? Fechas.Hoy();
        var d = desde ?? h.AddDays(-29);

        if (d > h) return (d, h, "'desde' no puede ser posterior a 'hasta'.");
        if (h.DayNumber - d.DayNumber > 366) return (d, h, "El rango no puede superar 366 días.");
        return (d, h, null);
    }

    public static DateTime Inicio(this DateOnly d) => d.ToDateTime(TimeOnly.MinValue);

    public static DateTime FinExclusivo(this DateOnly d) => d.AddDays(1).ToDateTime(TimeOnly.MinValue);
}

/* ------------------------------------------------------------------ */
/* Dashboard del administrador                                         */
/* ------------------------------------------------------------------ */

[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Roles = Roles.Admin)]
public class AdminDashboardController(AppDbContext db) : ControllerBase
{
    // GET /api/admin/dashboard?desde=2026-11-01&hasta=2026-11-30
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> Obtener(
        [FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, CancellationToken ct)
    {
        var (d, h, error) = Rango.Resolver(desde, hasta);
        if (error is not null) return BadRequest(new { error });

        var ini = d.Inicio();
        var fin = h.FinExclusivo();

        // Ventas del periodo
        var ventas = db.Venta.Where(v => v.Fechaventa >= ini && v.Fechaventa < fin);
        var cantidad = await ventas.CountAsync(ct);
        var monto = await ventas.SumAsync(v => (long?)v.Totalconiva, ct) ?? 0;

        var porPago = (await ventas
                .GroupBy(v => v.Estadopago)
                .Select(g => new { Estado = g.Key, N = g.Count() })
                .ToListAsync(ct))
            .ToDictionary(x => x.Estado ?? "Sin estado", x => x.N);

        var serie = (await ventas
                .Where(v => v.Fechaventa != null)
                .GroupBy(v => v.Fechaventa!.Value.Date)
                .Select(g => new { Dia = g.Key, Ventas = g.Count(), Monto = g.Sum(x => (long)x.Totalconiva) })
                .OrderBy(x => x.Dia)
                .ToListAsync(ct))
            .Select(x => new PuntoSerieDto(DateOnly.FromDateTime(x.Dia), x.Ventas, x.Monto))
            .ToList();

        // Usuarios y catálogo
        var clientes = await db.Cliente.CountAsync(ct);
        var emprendedores = await db.Emprendedor.CountAsync(ct);
        var nuevos = await db.Usuario.CountAsync(u => u.Fecharegistro >= d && u.Fecharegistro <= h, ct);
        var productosActivos = await db.Producto.CountAsync(p => p.Activo, ct);
        var serviciosActivos = await db.Servicio.CountAsync(s => s.Activo, ct);

        // Cotizaciones del periodo, por estado
        var cotizaciones = (await db.Cotizacion
                .Where(c => c.Fecha >= d && c.Fecha <= h)
                .GroupBy(c => c.Estado)
                .Select(g => new { Estado = g.Key, N = g.Count() })
                .ToListAsync(ct))
            .ToDictionary(x => x.Estado, x => x.N);

        // Devoluciones del periodo
        var devoluciones = await db.Devuelve
            .Where(v => v.Fecha >= d && v.Fecha <= h)
            .Select(v => new { v.Devolucion.Estado, v.Devolucion.Montoreembolso })
            .ToListAsync(ct);

        var resumenDevoluciones = new DevolucionesResumenDto(
            devoluciones.Count(x => x.Estado == null),
            devoluciones.Count(x => x.Estado == true),
            devoluciones.Count(x => x.Estado == false),
            devoluciones.Where(x => x.Estado == true).Sum(x => (long)x.Montoreembolso));

        // Calificaciones (la tabla no guarda fecha: es el total histórico)
        var totalCalificaciones = await db.Calificacion.CountAsync(ct);
        var promedio = await db.Calificacion.AverageAsync(c => (double?)c.Puntuacion, ct);

        return new DashboardDto(
            d,
            h,
            new VentasResumenDto(cantidad, monto, cantidad == 0 ? 0 : monto / cantidad, porPago),
            new UsuariosResumenDto(clientes, emprendedores, nuevos),
            new CatalogoResumenDto(productosActivos, serviciosActivos),
            cotizaciones,
            resumenDevoluciones,
            new CalificacionesResumenDto(totalCalificaciones, promedio),
            serie,
            await TopProductos(ini, fin, ct),
            await TopServicios(ini, fin, ct));
    }

    // Los 5 productos más vendidos (por unidades).
    private async Task<List<TopBienDto>> TopProductos(DateTime ini, DateTime fin, CancellationToken ct)
    {
        var top = await db.Compra
            .Where(c => c.Fecha >= ini && c.Fecha < fin)
            .GroupBy(c => c.ProductoId)
            .Select(g => new { Id = g.Key, Unidades = g.Sum(x => x.Cantidad) })
            .OrderByDescending(x => x.Unidades)
            .Take(5)
            .ToListAsync(ct);

        var ids = top.Select(x => x.Id).ToList();
        var nombres = await db.Producto
            .Where(p => ids.Contains(p.Idbien))
            .Select(p => new { p.Idbien, p.Nombre })
            .ToListAsync(ct);

        return top
            .Select(x => new TopBienDto(
                x.Id,
                nombres.FirstOrDefault(n => n.Idbien == x.Id)?.Nombre ?? $"Producto {x.Id}",
                x.Unidades))
            .ToList();
    }

    // Los 5 servicios más contratados.
    private async Task<List<TopBienDto>> TopServicios(DateTime ini, DateTime fin, CancellationToken ct)
    {
        var top = await db.Adquiere
            .Where(a => a.Fecha >= ini && a.Fecha < fin)
            .GroupBy(a => a.ServicioId)
            .Select(g => new { Id = g.Key, Contrataciones = g.Count() })
            .OrderByDescending(x => x.Contrataciones)
            .Take(5)
            .ToListAsync(ct);

        var ids = top.Select(x => x.Id).ToList();
        var nombres = await db.Servicio
            .Where(s => ids.Contains(s.Idbien))
            .Select(s => new { s.Idbien, s.Nombre })
            .ToListAsync(ct);

        return top
            .Select(x => new TopBienDto(
                x.Id,
                nombres.FirstOrDefault(n => n.Idbien == x.Id)?.Nombre ?? $"Servicio {x.Id}",
                x.Contrataciones))
            .ToList();
    }
}

/* ------------------------------------------------------------------ */
/* Reportes: ventas | cotizaciones | devoluciones                      */
/* ------------------------------------------------------------------ */

[ApiController]
[Route("api/admin/reportes")]
[Authorize(Roles = Roles.Admin)]
public class AdminReportesController(AppDbContext db) : ControllerBase
{
    private const int MaxFilas = 2000;

    // GET /api/admin/reportes/ventas?desde=...&hasta=...
    [HttpGet("{tipo}")]
    public async Task<ActionResult<ReporteTabular>> Obtener(
        string tipo, [FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, CancellationToken ct)
    {
        var (d, h, error) = Rango.Resolver(desde, hasta);
        if (error is not null) return BadRequest(new { error });

        var reporte = await Construir(tipo, d, h, ct);
        return reporte is null
            ? NotFound(new { error = "Tipo de reporte desconocido. Usa: ventas, cotizaciones o devoluciones." })
            : reporte;
    }

    // GET /api/admin/reportes/ventas/pdf?desde=...&hasta=...
    [HttpGet("{tipo}/pdf")]
    public async Task<IActionResult> ObtenerPdf(
        string tipo, [FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, CancellationToken ct)
    {
        var (d, h, error) = Rango.Resolver(desde, hasta);
        if (error is not null) return BadRequest(new { error });

        var reporte = await Construir(tipo, d, h, ct);
        if (reporte is null)
            return NotFound(new { error = "Tipo de reporte desconocido. Usa: ventas, cotizaciones o devoluciones." });

        var bytes = Pdfs.Reporte(reporte);
        return File(bytes, "application/pdf", $"reporte-{tipo.ToLowerInvariant()}-{d:yyyyMMdd}-{h:yyyyMMdd}.pdf");
    }

    private Task<ReporteTabular?> Construir(string tipo, DateOnly d, DateOnly h, CancellationToken ct) =>
        tipo.ToLowerInvariant() switch
        {
            "ventas" => Ventas(d, h, ct),
            "cotizaciones" => Cotizaciones(d, h, ct),
            "devoluciones" => Devoluciones(d, h, ct),
            _ => Task.FromResult<ReporteTabular?>(null),
        };

    private async Task<Dictionary<string, string>> NombresDe(IEnumerable<string> runs, CancellationToken ct)
    {
        var lista = runs.Distinct().ToList();
        var usuarios = await db.Usuario
            .Where(u => lista.Contains(u.Run))
            .Select(u => new { u.Run, u.Nombre1, u.Apellido1 })
            .ToListAsync(ct);

        return usuarios.ToDictionary(u => u.Run, u => $"{u.Nombre1} {u.Apellido1}".Trim());
    }

    private async Task<ReporteTabular?> Ventas(DateOnly d, DateOnly h, CancellationToken ct)
    {
        var ini = d.Inicio();
        var fin = h.FinExclusivo();
        var q = db.Venta.Where(v => v.Fechaventa >= ini && v.Fechaventa < fin);

        var filas = await q
            .OrderBy(v => v.Fechaventa)
            .Take(MaxFilas)
            .Select(v => new { v.Idventa, v.Fechaventa, v.Estadopago, v.Totalsiniva, v.Iva, v.Descuento, v.Totalconiva })
            .ToListAsync(ct);

        var cantidad = await q.CountAsync(ct);
        var neto = await q.SumAsync(v => (long?)v.Totalsiniva, ct) ?? 0;
        var iva = await q.SumAsync(v => (long?)v.Iva, ct) ?? 0;
        var total = await q.SumAsync(v => (long?)v.Totalconiva, ct) ?? 0;

        var resumen = new List<ResumenLinea>
        {
            new("Ventas", cantidad.ToString()),
            new("Neto", Formato.Pesos(neto)),
            new("IVA", Formato.Pesos(iva)),
            new("Total con IVA", Formato.Pesos(total)),
        };
        if (cantidad > MaxFilas)
            resumen.Add(new("Aviso", $"Se muestran las primeras {MaxFilas} de {cantidad} ventas; los totales incluyen todas."));

        return new ReporteTabular(
            "Reporte de ventas",
            $"Del {Formato.Fecha(d)} al {Formato.Fecha(h)}",
            ["N° venta", "Fecha", "Estado de pago", "Neto", "IVA", "Descuento", "Total"],
            filas.Select(v => new[]
            {
                v.Idventa.ToString(),
                Formato.Fecha(v.Fechaventa),
                v.Estadopago ?? "",
                Formato.Pesos(v.Totalsiniva),
                Formato.Pesos(v.Iva),
                Formato.Pesos(v.Descuento),
                Formato.Pesos(v.Totalconiva),
            }).ToList(),
            resumen);
    }

    private async Task<ReporteTabular?> Cotizaciones(DateOnly d, DateOnly h, CancellationToken ct)
    {
        var q = db.Cotizacion.Where(c => c.Fecha >= d && c.Fecha <= h);

        var filas = await q
            .OrderBy(c => c.Fecha)
            .ThenBy(c => c.Idcotizacion)
            .Take(MaxFilas)
            .Select(c => new { c.Idcotizacion, c.Fecha, c.Validez, c.Estado, c.Precio, c.ClienteId })
            .ToListAsync(ct);

        var nombres = await NombresDe(filas.Select(f => f.ClienteId), ct);

        var cantidad = await q.CountAsync(ct);
        var porEstado = await q
            .GroupBy(c => c.Estado)
            .Select(g => new { Estado = g.Key, N = g.Count() })
            .OrderBy(x => x.Estado)
            .ToListAsync(ct);
        var montoAceptado = await q
            .Where(c => c.Estado == EstadosCotizacion.Aceptada)
            .SumAsync(c => (long?)c.Precio, ct) ?? 0;

        var resumen = new List<ResumenLinea> { new("Cotizaciones", cantidad.ToString()) };
        resumen.AddRange(porEstado.Select(x => new ResumenLinea(x.Estado, x.N.ToString())));
        resumen.Add(new("Monto de las aceptadas", Formato.Pesos(montoAceptado)));
        if (cantidad > MaxFilas)
            resumen.Add(new("Aviso", $"Se muestran las primeras {MaxFilas} de {cantidad} cotizaciones."));

        return new ReporteTabular(
            "Reporte de cotizaciones",
            $"Del {Formato.Fecha(d)} al {Formato.Fecha(h)}",
            ["N°", "Fecha", "Cliente", "Estado", "Válida hasta", "Precio"],
            filas.Select(c => new[]
            {
                c.Idcotizacion.ToString(),
                Formato.Fecha(c.Fecha),
                nombres.GetValueOrDefault(c.ClienteId, c.ClienteId),
                c.Estado,
                Formato.Fecha(c.Validez),
                c.Estado == EstadosCotizacion.Pendiente ? "—" : Formato.Pesos(c.Precio),
            }).ToList(),
            resumen);
    }

    private static string TextoEstado(bool? estado) =>
        estado == null ? "Solicitada" : estado == true ? "Aprobada" : "Rechazada";

    private async Task<ReporteTabular?> Devoluciones(DateOnly d, DateOnly h, CancellationToken ct)
    {
        var q = db.Devuelve.Where(v => v.Fecha >= d && v.Fecha <= h);

        var filas = await q
            .OrderBy(v => v.Fecha)
            .ThenBy(v => v.DevolucionId)
            .Take(MaxFilas)
            .Select(v => new
            {
                v.DevolucionId,
                v.Fecha,
                ProductoNombre = v.Producto.Nombre,
                v.ClienteId,
                v.Devolucion.Motivo,
                v.Devolucion.Estado,
                v.Devolucion.Montoreembolso,
            })
            .ToListAsync(ct);

        var nombres = await NombresDe(filas.Select(f => f.ClienteId), ct);

        var todas = await q
            .Select(v => new { v.Devolucion.Estado, v.Devolucion.Montoreembolso })
            .ToListAsync(ct);

        var resumen = new List<ResumenLinea>
        {
            new("Devoluciones", todas.Count.ToString()),
            new("Solicitadas", todas.Count(x => x.Estado == null).ToString()),
            new("Aprobadas", todas.Count(x => x.Estado == true).ToString()),
            new("Rechazadas", todas.Count(x => x.Estado == false).ToString()),
            new("Total reembolsado", Formato.Pesos(todas.Where(x => x.Estado == true).Sum(x => (long)x.Montoreembolso))),
        };
        if (todas.Count > MaxFilas)
            resumen.Add(new("Aviso", $"Se muestran las primeras {MaxFilas} de {todas.Count} devoluciones."));

        return new ReporteTabular(
            "Reporte de devoluciones y reembolsos",
            $"Del {Formato.Fecha(d)} al {Formato.Fecha(h)}",
            ["N°", "Fecha", "Cliente", "Producto", "Motivo", "Estado", "Reembolso"],
            filas.Select(v => new[]
            {
                v.DevolucionId.ToString(),
                Formato.Fecha(v.Fecha),
                nombres.GetValueOrDefault(v.ClienteId, v.ClienteId),
                v.ProductoNombre,
                v.Motivo,
                TextoEstado(v.Estado),
                v.Estado == true ? Formato.Pesos(v.Montoreembolso) : "—",
            }).ToList(),
            resumen);
    }
}
