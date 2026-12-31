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

// Cantidad y MontoTotal cuentan solo ventas "Pagada". PorEstadoPago cuenta todas.
public record VentasResumenDto(int Cantidad, long MontoTotal, long Promedio, Dictionary<string, int> PorEstadoPago);

public record UsuariosResumenDto(int Total, int Clientes, int Emprendedores, int Administradores, int NuevosEnElPeriodo);

public record EstrellasDto(int Estrellas, int Cantidad);

public record VentaRecienteDto(int Id, string Cliente, string Emprendedor, string Detalle, long Total, string Estado, DateTime Fecha);

public record CatalogoResumenDto(int ProductosActivos, int ServiciosActivos);

public record DevolucionesResumenDto(int Pendientes, int Aprobadas, int Rechazadas, long MontoReembolsado);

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
    List<TopBienDto> TopServicios,
    List<EstrellasDto> DistribucionCalificaciones,
    List<VentaRecienteDto> VentasRecientes);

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

        // Ventas del periodo: todas, y solo las pagadas (las que cuentan como ingreso).
        var todas = db.Venta.Where(v => v.Fechaventa >= ini && v.Fechaventa < fin);
        var pagadas = todas.Where(v => v.Estadopago == EstadosVenta.Pagada);

        var cantidad = await pagadas.CountAsync(ct);
        var monto = await pagadas.SumAsync(v => (long?)v.Totalconiva, ct) ?? 0;

        var porPago = (await todas
                .GroupBy(v => v.Estadopago)
                .Select(g => new { Estado = g.Key, N = g.Count() })
                .ToListAsync(ct))
            .ToDictionary(x => x.Estado, x => x.N);

        var serie = (await pagadas
                .GroupBy(v => v.Fechaventa.Date)
                .Select(g => new { Dia = g.Key, Ventas = g.Count(), Monto = g.Sum(x => (long)x.Totalconiva) })
                .OrderBy(x => x.Dia)
                .ToListAsync(ct))
            .Select(x => new PuntoSerieDto(DateOnly.FromDateTime(x.Dia), x.Ventas, x.Monto))
            .ToList();

        // Usuarios y catálogo
        var totalUsuarios = await db.Usuario.CountAsync(ct);
        var clientes = await db.Cliente.CountAsync(ct);
        var emprendedores = await db.Emprendedor.CountAsync(ct);
        var administradores = await db.Administrador.CountAsync(ct);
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
            devoluciones.Count(x => x.Estado == EstadosDevolucion.Pendiente),
            devoluciones.Count(x => x.Estado == EstadosDevolucion.Aprobada),
            devoluciones.Count(x => x.Estado == EstadosDevolucion.Rechazada),
            devoluciones.Where(x => x.Estado == EstadosDevolucion.Aprobada).Sum(x => (long)x.Montoreembolso));

        // Calificaciones del periodo
        var calificaciones = db.Calificacion.Where(c => c.Fecha >= ini && c.Fecha < fin);
        var totalCalificaciones = await calificaciones.CountAsync(ct);
        var promedio = await calificaciones.AverageAsync(c => (double?)c.Puntuacion, ct);

        // Cuántas calificaciones hay de 1 a 5 estrellas (siempre las 5, aunque alguna sea 0)
        var porEstrellas = (await calificaciones
                .GroupBy(c => c.Puntuacion)
                .Select(g => new { Puntos = g.Key, N = g.Count() })
                .ToListAsync(ct))
            .ToDictionary(x => x.Puntos, x => x.N);
        var distribucion = Enumerable.Range(1, 5)
            .Select(e => new EstrellasDto(e, porEstrellas.GetValueOrDefault(e)))
            .ToList();

        // Las 5 ventas más recientes del periodo, con nombres de cliente y emprendedor
        var recientes = await todas
            .OrderByDescending(v => v.Fechaventa)
            .Take(5)
            .Select(v => new { v.Idventa, v.ClienteId, v.EmprendedorId, v.Descripcion, v.Totalconiva, v.Estadopago, v.Fechaventa })
            .ToListAsync(ct);
        var runsRecientes = recientes.Select(r => r.ClienteId).Concat(recientes.Select(r => r.EmprendedorId)).Distinct().ToList();
        var nombresRecientes = (await db.Usuario
                .Where(u => runsRecientes.Contains(u.Run))
                .Select(u => new { u.Run, u.Nombre1, u.Apellido1 })
                .ToListAsync(ct))
            .ToDictionary(u => u.Run, u => $"{u.Nombre1} {u.Apellido1}".Trim());
        var ventasRecientes = recientes
            .Select(r => new VentaRecienteDto(
                r.Idventa,
                nombresRecientes.GetValueOrDefault(r.ClienteId, r.ClienteId),
                nombresRecientes.GetValueOrDefault(r.EmprendedorId, r.EmprendedorId),
                r.Descripcion ?? "",
                r.Totalconiva,
                r.Estadopago,
                r.Fechaventa))
            .ToList();

        return new DashboardDto(
            d,
            h,
            new VentasResumenDto(cantidad, monto, cantidad == 0 ? 0 : monto / cantidad, porPago),
            new UsuariosResumenDto(totalUsuarios, clientes, emprendedores, administradores, nuevos),
            new CatalogoResumenDto(productosActivos, serviciosActivos),
            cotizaciones,
            resumenDevoluciones,
            new CalificacionesResumenDto(totalCalificaciones, promedio),
            serie,
            await TopProductos(ini, fin, ct),
            await TopServicios(ini, fin, ct),
            distribucion,
            ventasRecientes);
    }

    // Los 5 productos más vendidos (por unidades), solo de ventas pagadas.
    private async Task<List<TopBienDto>> TopProductos(DateTime ini, DateTime fin, CancellationToken ct)
    {
        var top = await db.Compra
            .Where(c => c.Venta.Fechaventa >= ini && c.Venta.Fechaventa < fin
                        && c.Venta.Estadopago == EstadosVenta.Pagada)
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

    // Los 5 servicios más contratados (por unidades), solo de ventas pagadas.
    private async Task<List<TopBienDto>> TopServicios(DateTime ini, DateTime fin, CancellationToken ct)
    {
        var top = await db.Adquiere
            .Where(a => a.Venta.Fechaventa >= ini && a.Venta.Fechaventa < fin
                        && a.Venta.Estadopago == EstadosVenta.Pagada)
            .GroupBy(a => a.ServicioId)
            .Select(g => new { Id = g.Key, Contrataciones = g.Sum(x => x.Cantidad) })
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
            .Select(v => new
            {
                v.Idventa,
                v.Fechaventa,
                v.ClienteId,
                v.Estadopago,
                v.Totalsiniva,
                v.Iva,
                v.Descuento,
                v.Totalconiva,
            })
            .ToListAsync(ct);

        var nombres = await NombresDe(filas.Select(f => f.ClienteId), ct);

        // Los totales cuentan solo las ventas pagadas.
        var pagadas = q.Where(v => v.Estadopago == EstadosVenta.Pagada);
        var cantidad = await q.CountAsync(ct);
        var nPagadas = await pagadas.CountAsync(ct);
        var nPendientes = await q.CountAsync(v => v.Estadopago == EstadosVenta.Pendiente, ct);
        var nCanceladas = await q.CountAsync(v => v.Estadopago == EstadosVenta.Cancelada, ct);
        var neto = await pagadas.SumAsync(v => (long?)v.Totalsiniva, ct) ?? 0;
        var iva = await pagadas.SumAsync(v => (long?)v.Iva, ct) ?? 0;
        var total = await pagadas.SumAsync(v => (long?)v.Totalconiva, ct) ?? 0;

        var resumen = new List<ResumenLinea>
        {
            new("Ventas pagadas", nPagadas.ToString()),
            new("Pendientes / canceladas", $"{nPendientes} / {nCanceladas}"),
            new("Neto (pagadas)", Formato.Pesos(neto)),
            new("IVA (pagadas)", Formato.Pesos(iva)),
            new("Total con IVA (pagadas)", Formato.Pesos(total)),
        };
        if (cantidad > MaxFilas)
            resumen.Add(new("Aviso", $"Se muestran las primeras {MaxFilas} de {cantidad} ventas; los totales incluyen todas."));

        return new ReporteTabular(
            "Reporte de ventas",
            $"Del {Formato.Fecha(d)} al {Formato.Fecha(h)}",
            ["N° venta", "Fecha", "Cliente", "Estado de pago", "Neto", "IVA", "Descuento", "Total"],
            filas.Select(v => new[]
            {
                v.Idventa.ToString(),
                Formato.Fecha(v.Fechaventa),
                nombres.GetValueOrDefault(v.ClienteId, v.ClienteId),
                v.Estadopago,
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
            .Select(c => new { c.Idcotizacion, c.Fecha, c.Validez, c.Estado, c.Precio, c.ClienteId, c.EmprendedorId })
            .ToListAsync(ct);

        var nombres = await NombresDe(
            filas.Select(f => f.ClienteId).Concat(filas.Select(f => f.EmprendedorId)), ct);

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
            ["N°", "Fecha", "Cliente", "Emprendedor", "Estado", "Válida hasta", "Precio"],
            filas.Select(c => new[]
            {
                c.Idcotizacion.ToString(),
                Formato.Fecha(c.Fecha),
                nombres.GetValueOrDefault(c.ClienteId, c.ClienteId),
                nombres.GetValueOrDefault(c.EmprendedorId, c.EmprendedorId),
                c.Estado,
                Formato.Fecha(c.Validez),
                Formato.Pesos(c.Precio),
            }).ToList(),
            resumen);
    }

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
                ClienteId = v.Venta.ClienteId,
                v.Devolucion.Motivo,
                v.Devolucion.Estado,
                v.Devolucion.Cantidad,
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
            new("Pendientes", todas.Count(x => x.Estado == EstadosDevolucion.Pendiente).ToString()),
            new("Aprobadas", todas.Count(x => x.Estado == EstadosDevolucion.Aprobada).ToString()),
            new("Rechazadas", todas.Count(x => x.Estado == EstadosDevolucion.Rechazada).ToString()),
            new("Total reembolsado", Formato.Pesos(
                todas.Where(x => x.Estado == EstadosDevolucion.Aprobada).Sum(x => (long)x.Montoreembolso))),
        };
        if (todas.Count > MaxFilas)
            resumen.Add(new("Aviso", $"Se muestran las primeras {MaxFilas} de {todas.Count} devoluciones."));

        return new ReporteTabular(
            "Reporte de devoluciones y reembolsos",
            $"Del {Formato.Fecha(d)} al {Formato.Fecha(h)}",
            ["N°", "Fecha", "Cliente", "Producto", "Cant.", "Motivo", "Estado", "Reembolso"],
            filas.Select(v => new[]
            {
                v.DevolucionId.ToString(),
                Formato.Fecha(v.Fecha),
                nombres.GetValueOrDefault(v.ClienteId, v.ClienteId),
                v.ProductoNombre,
                v.Cantidad.ToString(),
                v.Motivo,
                v.Estado,
                v.Estado == EstadosDevolucion.Aprobada ? Formato.Pesos(v.Montoreembolso) : "—",
            }).ToList(),
            resumen);
    }
}

/* ------------------------------------------------------------------ */
/* Listado de ventas (para la pantalla de reportes)                    */
/* ------------------------------------------------------------------ */

public record VentaListadoDto(int Id, DateTime Fecha, string ClienteId, string Cliente, long Total, string Estado);

[ApiController]
[Route("api/admin/ventas/resumen")]
[Authorize(Roles = Roles.Admin)]
public class AdminVentasController(AppDbContext db) : ControllerBase
{
    private const int MaxFilas = 5000;

    // GET /api/admin/ventas?desde=2026-01-01&hasta=2026-11-30
    // Por defecto: el último año. Estado de pago: Pagada, Pendiente o Cancelada.
    [HttpGet]
    public async Task<ActionResult<List<VentaListadoDto>>> Listar(
        [FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, CancellationToken ct)
    {
        var h = hasta ?? Fechas.Hoy();
        var d = desde ?? h.AddDays(-365);
        if (d > h) return BadRequest(new { error = "'desde' no puede ser posterior a 'hasta'." });

        var ini = d.Inicio();
        var fin = h.FinExclusivo();

        var filas = await db.Venta
            .Where(v => v.Fechaventa >= ini && v.Fechaventa < fin)
            .OrderByDescending(v => v.Fechaventa)
            .Take(MaxFilas)
            .Select(v => new { v.Idventa, v.Fechaventa, v.ClienteId, v.Totalconiva, v.Estadopago })
            .ToListAsync(ct);

        var runs = filas.Select(f => f.ClienteId).Distinct().ToList();
        var nombres = (await db.Usuario
                .Where(u => runs.Contains(u.Run))
                .Select(u => new { u.Run, u.Nombre1, u.Apellido1 })
                .ToListAsync(ct))
            .ToDictionary(u => u.Run, u => $"{u.Nombre1} {u.Apellido1}".Trim());

        return filas
            .Select(f => new VentaListadoDto(
                f.Idventa,
                f.Fechaventa,
                f.ClienteId,
                nombres.GetValueOrDefault(f.ClienteId, f.ClienteId),
                f.Totalconiva,
                f.Estadopago))
            .ToList();
    }
}