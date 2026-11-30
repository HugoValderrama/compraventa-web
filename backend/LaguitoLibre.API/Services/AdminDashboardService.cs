using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Dashboard;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

/// <summary>Consultas del dashboard del administrador (comercial, operativo, calidad).</summary>
public class AdminDashboardService
{
    private readonly AppDbContext _context;
    public AdminDashboardService(AppDbContext context) => _context = context;

    // ---------- helpers ----------

    private static string? ValidarRango(DashboardFiltroDto f)
        => f.Desde.HasValue && f.Hasta.HasValue && f.Desde > f.Hasta
            ? "La fecha 'desde' no puede ser posterior a 'hasta'."
            : null;

    // Sin desde/hasta: últimos 12 meses
    private static (DateOnly D0, DateOnly H0, DateTime D, DateTime H) Rango(DashboardFiltroDto f)
    {
        var h0 = f.Hasta ?? DateOnly.FromDateTime(DateTime.Now);
        var d0 = f.Desde ?? h0.AddMonths(-12);
        return (d0, h0, d0.ToDateTime(TimeOnly.MinValue), h0.AddDays(1).ToDateTime(TimeOnly.MinValue));
    }

    private static DateTime Ahora() => DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);

    private async Task<Dictionary<string, string>> NombresAsync(IEnumerable<string> runs)
    {
        var ids = runs.Distinct().ToList();
        return await _context.Usuario.Where(u => ids.Contains(u.Run))
            .ToDictionaryAsync(u => u.Run, u => u.Nombre1 + " " + u.Apellido1);
    }

    // ---------- comercial ----------

    public async Task<ServiceResult<DashboardComercialDto>> ComercialAsync(DashboardFiltroDto filtro)
    {
        var error = ValidarRango(filtro);
        if (error != null) return ServiceResult<DashboardComercialDto>.BadRequest(error);

        var (_, _, d, h) = Rango(filtro);

        var ventas = await _context.Venta.AsNoTracking()
            .Where(v => v.Fechaventa >= d && v.Fechaventa < h && v.Estadopago != "Cancelada")
            .Select(v => new { v.Fechaventa, v.Totalconiva, v.EmprendedorId, v.MetodopagoId })
            .ToListAsync();

        var porMes = ventas.GroupBy(v => new { v.Fechaventa.Year, v.Fechaventa.Month })
            .OrderBy(g => g.Key.Year).ThenBy(g => g.Key.Month)
            .Select(g => new MesIngresoDto($"{g.Key.Year}-{g.Key.Month:00}", g.Sum(v => v.Totalconiva), g.Count()))
            .ToList();

        static bool FinDeSemana(DateTime f) => f.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;
        var habil = ventas.Where(v => !FinDeSemana(v.Fechaventa)).ToList();
        var finde = ventas.Where(v => FinDeSemana(v.Fechaventa)).ToList();

        // Variación del mes en curso vs el anterior (independiente del rango)
        var ini = new DateTime(DateTime.Now.Year, DateTime.Now.Month, 1);
        var iniPrev = ini.AddMonths(-1);
        var actual = await _context.Venta
            .Where(v => v.Estadopago != "Cancelada" && v.Fechaventa >= ini)
            .SumAsync(v => v.Totalconiva);
        var previo = await _context.Venta
            .Where(v => v.Estadopago != "Cancelada" && v.Fechaventa >= iniPrev && v.Fechaventa < ini)
            .SumAsync(v => v.Totalconiva);
        decimal? variacion = previo == 0 ? null : Math.Round((actual - previo) * 100m / previo, 2);

        var topProductosRaw = await (from c in _context.Compra
                                     join v in _context.Venta on c.VentaId equals v.Idventa
                                     join p in _context.Producto on c.ProductoId equals p.Idbien
                                     where v.Fechaventa >= d && v.Fechaventa < h && v.Estadopago != "Cancelada"
                                     group c by new { p.Idbien, p.Nombre } into g
                                     orderby g.Sum(x => x.Cantidad * x.Preciounitario) descending
                                     select new
                                     {
                                         g.Key.Idbien,
                                         g.Key.Nombre,
                                         Unidades = g.Sum(x => x.Cantidad),
                                         Ingresos = g.Sum(x => x.Cantidad * x.Preciounitario)
                                     }).Take(10).ToListAsync();
        var topProductos = topProductosRaw
            .Select(x => new TopProductoDto(x.Idbien, x.Nombre, x.Unidades, x.Ingresos))
            .ToList();

        var vend = ventas.GroupBy(v => v.EmprendedorId)
            .Select(g => new { Id = g.Key, Ventas = g.Count(), Ingresos = g.Sum(v => v.Totalconiva) })
            .OrderByDescending(x => x.Ingresos).Take(10).ToList();
        var nombres = await NombresAsync(vend.Select(x => x.Id));

        var metodoIds = ventas.Select(v => v.MetodopagoId).Distinct().ToList();
        var tipos = await _context.Metodopago
            .Include(m => m.Bin)
            .Where(m => metodoIds.Contains(m.Idmetodopago))
            .ToDictionaryAsync(
                m => m.Idmetodopago,
                m => m.Bin != null ? m.Bin.Tipo : (m.Codtransferencia != null ? "Transferencia" : "Efectivo")
            );

        var dto = new DashboardComercialDto
        {
            TotalIngresos = ventas.Sum(v => v.Totalconiva),
            TotalVentas = ventas.Count,
            TicketPromedio = ventas.Count == 0 ? 0 : (decimal)Math.Round(ventas.Average(v => v.Totalconiva)),
            IngresosPorMes = porMes,
            VariacionMensual = new VariacionMensualDto(actual, previo, variacion),
            HabilVsFinDeSemana = new HabilVsFinDeSemanaDto(
                new SegmentoDiasDto(habil.Sum(v => v.Totalconiva), habil.Count),
                new SegmentoDiasDto(finde.Sum(v => v.Totalconiva), finde.Count)),
            TopProductos = topProductos,
            TopVendedores = vend
                .Select(x => new TopVendedorDto(x.Id, nombres.GetValueOrDefault(x.Id, x.Id), x.Ventas, x.Ingresos))
                .ToList(),
            IngresosPorMedioPago = ventas
                .GroupBy(v => tipos.GetValueOrDefault(v.MetodopagoId, "N/A"))
                .Select(g => new MedioPagoIngresoDto(g.Key, g.Count(), g.Sum(v => v.Totalconiva)))
                .ToList()
        };

        return ServiceResult<DashboardComercialDto>.Ok(dto);
    }

    // ---------- operativo ----------

    public async Task<ServiceResult<DashboardOperativoDto>> OperativoAsync(DashboardFiltroDto filtro)
    {
        var error = ValidarRango(filtro);
        if (error != null) return ServiceResult<DashboardOperativoDto>.BadRequest(error);

        var (_, _, d, h) = Rango(filtro);

        var envios = await (from v in _context.Venta.AsNoTracking()
                            where v.Fechaventa >= d && v.Fechaventa < h && v.Estadopago != "Cancelada"
                            join r in _context.Requiere on v.Idventa equals r.VentaId
                            join de in _context.Despacho on r.DespachoId equals de.Idseguimiento
                            select new { de.Estadoenvio, de.Fechasalida, de.Fechallegada, de.EmpresatransporteId })
                           .ToListAsync();

        var sinDespacho = await _context.Venta.CountAsync(v =>
            v.Fechaventa >= d && v.Fechaventa < h && v.Estadopago != "Cancelada"
            && !_context.Requiere.Any(r => r.VentaId == v.Idventa));

        var transportes = await _context.Empresatransporte
            .ToDictionaryAsync(t => t.Rut, t => t.Razonsocial);

        var transito = envios.Where(e => e.Fechasalida != null && e.Fechallegada != null)
            .GroupBy(e => e.EmpresatransporteId)
            .Select(g => new TransporteHorasDto(
                transportes.GetValueOrDefault(g.Key, g.Key),
                Math.Round(g.Average(e => (e.Fechallegada!.Value - e.Fechasalida!.Value).TotalHours), 1)))
            .ToList();

        // Regiones con más envíos de más de 10 kg
        var regionesRaw = await (from v in _context.Venta
                                 where v.Fechaventa >= d && v.Fechaventa < h && v.Estadopago != "Cancelada"
                                 join r in _context.Requiere on v.Idventa equals r.VentaId
                                 join de in _context.Despacho on r.DespachoId equals de.Idseguimiento
                                 where de.Peso > 10
                                 join di in _context.Direccion on de.DireccionId equals di.Iddireccion
                                 join cp in _context.Codigopostal on di.Codigopostal equals cp.Codigopostal1
                                 join co in _context.Comuna on cp.ComunaId equals co.Id
                                 join pr in _context.Provincia on co.IdProvincia equals pr.Id
                                 join rg in _context.Region on pr.IdRegion equals rg.Id
                                 group de by rg.Nombre into g
                                 orderby g.Count() descending
                                 select new { Region = g.Key, Envios = g.Count() })
                                .Take(10).ToListAsync();

        var porEstado = envios.GroupBy(e => EstadoPedido.Mostrar(e.Estadoenvio))
            .Select(g => new EstadoConteoDto(g.Key, g.Count()))
            .ToList();
        if (sinDespacho > 0) porEstado.Add(new EstadoConteoDto("Recibido", sinDespacho));

        var dto = new DashboardOperativoDto
        {
            TotalEnvios = envios.Count,
            PedidosPorEstado = porEstado,
            EnPreparacion = envios.Count(e => e.Estadoenvio == "En Preparación"),
            TransitoPorTransporte = transito,
            EnviosPorTransporte = envios
                .GroupBy(e => transportes.GetValueOrDefault(e.EmpresatransporteId, e.EmpresatransporteId))
                .Select(g => new TransporteConteoDto(g.Key, g.Count()))
                .ToList(),
            RegionesEnviosPesados = regionesRaw.Select(r => new RegionConteoDto(r.Region, r.Envios)).ToList()
        };

        return ServiceResult<DashboardOperativoDto>.Ok(dto);
    }

    // ---------- calidad ----------

    public async Task<ServiceResult<DashboardCalidadDto>> CalidadAsync(DashboardFiltroDto filtro)
    {
        var error = ValidarRango(filtro);
        if (error != null) return ServiceResult<DashboardCalidadDto>.BadRequest(error);

        var (d0, h0, d, h) = Rango(filtro);
        var limite48 = Ahora().AddHours(-48);

        var distribucionRaw = await _context.Calificacion
            .Where(c => c.Fecha >= d && c.Fecha < h)
            .GroupBy(c => c.Puntuacion)
            .Select(g => new { Puntuacion = g.Key, Cantidad = g.Count() })
            .OrderBy(x => x.Puntuacion).ToListAsync();
        var distribucion = distribucionRaw
            .Select(x => new PuntuacionConteoDto((int)x.Puntuacion, x.Cantidad))
            .ToList();

        var promedios = await (from ce in _context.Calificaemprendedor
                               join c in _context.Calificacion on ce.CalificacionId equals c.Idcalificacion
                               join v in _context.Venta on ce.VentaId equals v.Idventa
                               where c.Fecha >= d && c.Fecha < h
                               group c by v.EmprendedorId into g
                               select new
                               {
                                   Id = g.Key,
                                   Promedio = g.Average(x => (double)x.Puntuacion),
                                   Cantidad = g.Count()
                               }).ToListAsync();
        var nombres = await NombresAsync(promedios.Select(p => p.Id));
        var ranking = promedios
            .OrderBy(p => p.Promedio).Take(15)
            .Select(p => new EmprendedorCalificacionDto(
                p.Id, nombres.GetValueOrDefault(p.Id, p.Id),
                (decimal)Math.Round(p.Promedio, 2), p.Cantidad, p.Promedio < 3))
            .ToList();

        var preguntasPendientes = await _context.Pregunta.CountAsync(p => !p.Estado && p.Fecha < limite48);
        var mensajesPendientes = await _context.Mensaje.CountAsync(m => !m.Leido && m.Fechaenvio < limite48);

        var aprobadas = await (from dv in _context.Devuelve
                               join dev in _context.Devolucion on dv.DevolucionId equals dev.Iddevolucion
                               where dev.Estado == "Aprobada" && dv.Fecha >= d0 && dv.Fecha <= h0
                               select dev.Montoreembolso).ToListAsync();
        var ventasPeriodo = await _context.Venta.CountAsync(v =>
            v.Fechaventa >= d && v.Fechaventa < h && v.Estadopago != "Cancelada");

        var stockRaw = await (from c in _context.Contiene
                              where c.Stock < 10
                              join p in _context.Producto on c.ProductoId equals p.Idbien
                              orderby c.Stock
                              select new { ProductoId = p.Idbien, p.Nombre, c.VarianteId, c.Stock })
                             .Take(20).ToListAsync();
        var stockCritico = stockRaw
            .Select(x =>
            {
                var variante = Convert.ToString(x.VarianteId);
                return new StockCriticoDto(x.ProductoId, x.Nombre,
                    string.IsNullOrEmpty(variante) ? null : variante, (int)x.Stock);
            })
            .ToList();

        var totalCalif = distribucion.Sum(x => x.Cantidad);

        var dto = new DashboardCalidadDto
        {
            PuntuacionPromedio = totalCalif == 0
                ? 0
                : (decimal)Math.Round(distribucion.Sum(x => x.Puntuacion * x.Cantidad) / (double)totalCalif, 2),
            DistribucionPuntuaciones = distribucion,
            EmprendedoresPeorCalificados = ranking,
            SinResponder48h = new SinResponderDto(preguntasPendientes, mensajesPendientes),
            Devoluciones = new DevolucionesResumenDto(
                aprobadas.Count,
                aprobadas.Sum(m => (decimal)m),
                ventasPeriodo == 0 ? 0 : (decimal)Math.Round(aprobadas.Count * 100.0 / ventasPeriodo, 2)),
            StockCritico = stockCritico
        };

        return ServiceResult<DashboardCalidadDto>.Ok(dto);
    }
}
