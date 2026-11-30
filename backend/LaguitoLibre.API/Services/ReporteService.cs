using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Reportes;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

public class ReporteService
{
    private readonly AppDbContext _context;
    private readonly PedidoDetalleService _detalle;

    public ReporteService(AppDbContext context, PedidoDetalleService detalle)
    { _context = context; _detalle = detalle; }

    private async Task<string> NombreAsync(string run) =>
        await _context.Usuario.Where(u => u.Run == run)
            .Select(u => u.Nombre1 + " " + u.Apellido1).FirstOrDefaultAsync() ?? run;

    // Boleta: cliente dueño, vendedor de esa venta o administrador. Otro = 404.
    public async Task<ServiceResult<BoletaDatosDto>> ObtenerDatosBoletaAsync(int id, string usuarioId, bool esAdmin)
    {
        var d = await _detalle.ObtenerAsync(id);
        if (d == null || !(d.ClienteId == usuarioId || d.EmprendedorId == usuarioId || esAdmin))
            return ServiceResult<BoletaDatosDto>.NotFound("Venta no encontrada.");

        return ServiceResult<BoletaDatosDto>.Ok(
            new BoletaDatosDto(d, await NombreAsync(d.ClienteId), await NombreAsync(d.EmprendedorId)));
    }

    // Historial: cliente (propio) o administrador (clienteId solo lo respeta el admin)
    public async Task<ServiceResult<HistorialDatosDto>> ObtenerHistorialAsync(
        string usuarioId, bool esAdmin, string? clienteId, DateOnly? desde, DateOnly? hasta)
    {
        var cliente = esAdmin && !string.IsNullOrWhiteSpace(clienteId) ? clienteId : usuarioId;

        var q = _context.Venta.AsNoTracking().Where(v => v.ClienteId == cliente);
        if (desde != null) { var d0 = desde.Value.ToDateTime(TimeOnly.MinValue); q = q.Where(v => v.Fechaventa >= d0); }
        if (hasta != null) { var h0 = hasta.Value.AddDays(1).ToDateTime(TimeOnly.MinValue); q = q.Where(v => v.Fechaventa < h0); }

        var filas = await (from v in q
                           join u in _context.Usuario on v.EmprendedorId equals u.Run
                           join r in _context.Requiere on v.Idventa equals r.VentaId into rj
                           from r in rj.DefaultIfEmpty()
                           join de in _context.Despacho on (int?)r.DespachoId equals (int?)de.Idseguimiento into dj
                           from de in dj.DefaultIfEmpty()
                           orderby v.Fechaventa descending
                           select new
                           {
                               v.Idventa, v.Fechaventa, Vendedor = u.Nombre1 + " " + u.Apellido1,
                               v.Totalconiva, Costo = de != null ? de.Costoenvioproyectado : null,
                               v.Estadopago, Envio = de != null ? de.Estadoenvio : null
                           }).ToListAsync();

        var ventas = filas.Select(f => new HistorialVenta(f.Idventa, f.Fechaventa, f.Vendedor,
            f.Totalconiva + (f.Costo ?? 0), f.Estadopago, EstadoPedido.Mostrar(f.Envio))).ToList();

        var ids = filas.Select(f => f.Idventa).ToList();
        var devs = await (from dv in _context.Devuelve
                          where ids.Contains(dv.VentaId)
                          join dev in _context.Devolucion on dv.DevolucionId equals dev.Iddevolucion
                          where dev.Estado == "Aprobada"
                          join p in _context.Producto on dv.ProductoId equals p.Idbien
                          select new DevolucionFila(dv.VentaId, p.Nombre, dev.Motivo, dev.Montoreembolso, dv.Fecha)
                         ).ToListAsync();

        var rango = $"{(desde?.ToString("dd-MM-yyyy") ?? "inicio")} a {(hasta?.ToString("dd-MM-yyyy") ?? "hoy")}";
        return ServiceResult<HistorialDatosDto>.Ok(
            new HistorialDatosDto(cliente, $"{await NombreAsync(cliente)} ({cliente})", rango, ventas, devs));
    }

    // Modulo de reportes (frame 42, solo admin)
    public async Task<ReporteVentasResponseDto> ListarVentasAsync(ReporteVentasFiltroDto f)
    {
        var pagina = Math.Max(1, f.Pagina);
        var tamano = Math.Clamp(f.Tamano, 1, 100);

        var q = _context.Venta.AsNoTracking().AsQueryable();
        if (f.Desde != null) { var d0 = f.Desde.Value.ToDateTime(TimeOnly.MinValue); q = q.Where(v => v.Fechaventa >= d0); }
        if (f.Hasta != null) { var h0 = f.Hasta.Value.AddDays(1).ToDateTime(TimeOnly.MinValue); q = q.Where(v => v.Fechaventa < h0); }
        if (!string.IsNullOrWhiteSpace(f.Texto))
        {
            var patron = $"%{f.Texto.Trim()}%";
            q = q.Where(v => _context.Compra.Any(c => c.VentaId == v.Idventa
                    && EF.Functions.ILike(c.Producto.Nombre, patron))
                || _context.Adquiere.Any(a => a.VentaId == v.Idventa
                    && EF.Functions.ILike(a.Servicio.Nombre, patron)));
        }
        if (!string.IsNullOrWhiteSpace(f.Transporte))
        {
            var transporte = f.Transporte;
            q = q.Where(v => (from r in _context.Requiere
                              where r.VentaId == v.Idventa
                              join d in _context.Despacho on r.DespachoId equals d.Idseguimiento
                              select d.EmpresatransporteId).Contains(transporte));
        }

        var total = await q.CountAsync();
        // Los totales excluyen las ventas Canceladas; "total" (conteo) las incluye.
        var sumas = await q.Where(v => v.Estadopago != "Cancelada")
            .GroupBy(_ => 1)
            .Select(g => new { neto = g.Sum(v => v.Totalsiniva), iva = g.Sum(v => v.Iva), total = g.Sum(v => v.Totalconiva) })
            .FirstOrDefaultAsync();
        var filas = await q.OrderByDescending(v => v.Fechaventa).Skip((pagina - 1) * tamano).Take(tamano)
            .Select(v => new { v.Idventa, v.ClienteId, v.EmprendedorId, v.Fechaventa, v.Totalsiniva, v.Iva, v.Descuento, v.Totalconiva, v.Estadopago })
            .ToListAsync();

        return new ReporteVentasResponseDto
        {
            Total = total, Pagina = pagina, Tamano = tamano,
            Totales = new TotalesReporteDto { Neto = sumas?.neto ?? 0, Iva = sumas?.iva ?? 0, Total = sumas?.total ?? 0 },
            Items = filas.Select(v => new ReporteVentaItemDto
            {
                Idventa = v.Idventa, ClienteId = v.ClienteId, EmprendedorId = v.EmprendedorId,
                Fechaventa = v.Fechaventa, Totalsiniva = v.Totalsiniva, Iva = v.Iva,
                Descuento = v.Descuento, Totalconiva = v.Totalconiva, Estadopago = v.Estadopago
            }).ToList()
        };
    }
}
