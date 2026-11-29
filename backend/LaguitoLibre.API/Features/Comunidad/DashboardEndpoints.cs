using System.Data;
using System.Security.Claims;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Features.Catalogo;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Features.Comunidad;

internal static class DashboardEndpoints
{
    internal static async Task<IResult> Obtener(AppDbContext db, ClaimsPrincipal user, TimeProvider clock,
        CancellationToken ct, string periodo = "30d")
    {
        if (periodo is not ("7d" or "30d" or "12m"))
            return ComunidadConsultas.Error("periodo", "Usa 7d, 30d o 12m.");
        var run = ComunidadConsultas.Run(user);
        if (run is null || !await db.Emprendedor.AnyAsync(e => e.UsuarioId == run, ct)) return Results.Forbid();
        var hoy = ProductosConsultas.HoyEnChile(clock.GetUtcNow().UtcDateTime);
        var dias = periodo == "7d" ? 7 : 30;
        var primero = new DateOnly(hoy.Year, hoy.Month, 1);
        var inicio = periodo == "12m" ? primero.AddMonths(-11) : hoy.AddDays(1 - dias);
        var anterior = periodo == "12m" ? inicio.AddMonths(-12) : inicio.AddDays(-dias);
        var fin = periodo == "12m" ? primero.AddMonths(1) : hoy.AddDays(1);
        // Venta.FechaVenta es timestamp SIN zona: límites en calendario de Chile,
        // con DateTimeKind.Unspecified, igual que los datos almacenados.
        var desde = inicio.ToDateTime(TimeOnly.MinValue);
        var antes = anterior.ToDateTime(TimeOnly.MinValue);
        var hasta = fin.ToDateTime(TimeOnly.MinValue);
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
        var ventas = db.Venta.AsNoTracking().Where(v => v.EmprendedorId == run);
        var pagadas = ventas.Where(v => v.Estadopago == "Pagada");
        var actuales = pagadas.Where(v => v.Fechaventa >= desde && v.Fechaventa < hasta);
        var total = await actuales.Select(v => (long?)v.Totalconiva).SumAsync(ct) ?? 0L;
        var totalPrevio = await pagadas.Where(v => v.Fechaventa >= antes && v.Fechaventa < desde)
            .Select(v => (long?)v.Totalconiva).SumAsync(ct) ?? 0L;
        var cantidad = await actuales.LongCountAsync(ct);
        var movimientos = await actuales.GroupBy(v => v.Fechaventa.Date)
            .Select(g => new { Fecha = g.Key, Total = g.Sum(v => (long)v.Totalconiva) }).ToListAsync(ct);
        var porClave = movimientos.GroupBy(m => periodo == "12m"
            ? new DateOnly(m.Fecha.Year, m.Fecha.Month, 1) : DateOnly.FromDateTime(m.Fecha))
            .ToDictionary(g => g.Key, g => g.Sum(m => m.Total));
        var serie = Enumerable.Range(0, periodo == "12m" ? 12 : dias).Select(i =>
        {
            var fecha = periodo == "12m" ? inicio.AddMonths(i) : inicio.AddDays(i);
            return new { fecha, total = porClave.GetValueOrDefault(fecha) };
        }).ToList();
        var estados = await ventas.GroupBy(v => v.Estadopago)
            .Select(g => new { Estado = g.Key, Total = g.LongCount() }).ToDictionaryAsync(g => g.Estado, g => g.Total, ct);
        var recientes = await ventas.OrderByDescending(v => v.Fechaventa).ThenByDescending(v => v.Idventa)
            .Take(5).Select(v => new { id = v.Idventa, fecha = v.Fechaventa,
                cliente = v.Cliente.Usuario.Nombre1, total = v.Totalconiva, estado = v.Estadopago }).ToListAsync(ct);
        var top = await db.Compra.AsNoTracking().Where(c => c.Venta.EmprendedorId == run
            && c.Venta.Estadopago == "Pagada" && c.Venta.Fechaventa >= desde && c.Venta.Fechaventa < hasta)
            .GroupBy(c => new { c.ProductoId, c.Producto.Nombre })
            .Select(g => new { productoId = g.Key.ProductoId, nombre = g.Key.Nombre,
                unidades = g.Sum(c => (long)c.Cantidad), total = g.Sum(c => (long)c.Cantidad * c.Preciounitario) })
            .OrderByDescending(p => p.unidades).ThenBy(p => p.productoId).Take(5).ToListAsync(ct);
        var productos = db.Producto.AsNoTracking().Where(p => p.EmprendedorId == run);
        var servicios = db.Servicio.AsNoTracking().Where(p => p.EmprendedorId == run);
        var stock = await productos.Select(p => new { productoId = p.Idbien, varianteId = p.Idbien,
            productoNombre = p.Nombre, etiqueta = "Stock total del producto", sku = "",
            stock = p.Contiene.Select(c => (long?)c.Stock).Sum() ?? 0L })
            .Where(p => p.stock < 5).OrderBy(p => p.stock).ThenBy(p => p.productoId).Take(50).ToListAsync(ct);
        var totalProductos = await productos.LongCountAsync(ct);
        var totalServicios = await servicios.LongCountAsync(ct);
        var productosPublicados = await ProductosConsultas.Visibles(db, hoy).LongCountAsync(p => p.EmprendedorId == run, ct);
        var serviciosPublicados = await ServiciosConsultas.Visibles(db, hoy).LongCountAsync(p => p.EmprendedorId == run, ct);
        var preguntas = await db.Pregunta.LongCountAsync(p => p.Contesta == null
            && (p.Consulta != null && p.Consulta.Producto.EmprendedorId == run
                || p.Averigua != null && p.Averigua.Servicio.EmprendedorId == run), ct);
        var cotizaciones = await db.Cotizacion.LongCountAsync(c => c.EmprendedorId == run
            && c.Estado == "Solicitada" && c.Validez >= hoy, ct);
        await tx.CommitAsync(ct);
        return Results.Ok(new { periodo, desde = inicio, hasta = fin.AddDays(-1), moneda = "CLP",
            ventas = new { total, pedidos = cantidad, ticketPromedio = cantidad > 0 ? Math.Round((decimal)total / cantidad, 0, MidpointRounding.AwayFromZero) : 0m,
                variacionPct = totalPrevio > 0 ? Math.Round(((decimal)total - totalPrevio) * 100m / totalPrevio, 2) : (decimal?)null },
            serie, pagosPorEstado = estados, pedidosRecientes = recientes, topProductos = top, stockCritico = stock,
            cotizacionesPendientes = cotizaciones, preguntasPendientes = preguntas,
            publicaciones = new { totalProductos, totalServicios, productosPublicados, serviciosPublicados } });
    }
}
