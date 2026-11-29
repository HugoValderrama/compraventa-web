using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Common;
using LaguitoLibre.API.DTOs.Compras;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

public class CompraClienteService
{
    private readonly AppDbContext _context;
    public CompraClienteService(AppDbContext context) => _context = context;

    public async Task<PagedResultDto<VentaListadoDto>> ListarAsync(string clienteId, ComprasFiltroDto f)
    {
        var pagina = Math.Max(1, f.Pagina);
        var tamano = Math.Clamp(f.Tamano, 1, 100);

        var q = _context.Venta.AsNoTracking().Where(v => v.ClienteId == clienteId);
        if (f.Desde != null) { var d = f.Desde.Value.ToDateTime(TimeOnly.MinValue); q = q.Where(v => v.Fechaventa >= d); }
        if (f.Hasta != null) { var h = f.Hasta.Value.AddDays(1).ToDateTime(TimeOnly.MinValue); q = q.Where(v => v.Fechaventa < h); }
        if (!string.IsNullOrWhiteSpace(f.EstadoPago)) q = q.Where(v => v.Estadopago == f.EstadoPago);

        var total = await q.CountAsync();
        var ventas = await q.OrderByDescending(v => v.Fechaventa)
            .Skip((pagina - 1) * tamano).Take(tamano)
            .Select(v => new { v.Idventa, v.EmprendedorId, v.Fechaventa, v.Totalsiniva, v.Iva, v.Descuento, v.Totalconiva, v.Estadopago })
            .ToListAsync();

        var ids = ventas.Select(v => v.Idventa).ToList();
        var envios = await (from r in _context.Requiere
                            where ids.Contains(r.VentaId)
                            join de in _context.Despacho on r.DespachoId equals de.Idseguimiento
                            select new { r.VentaId, de.Estadoenvio, de.Costoenvioproyectado }
                           ).ToDictionaryAsync(x => x.VentaId);

        var items = ventas.Select(v =>
        {
            envios.TryGetValue(v.Idventa, out var e);
            var costo = e?.Costoenvioproyectado ?? 0;
            return new VentaListadoDto
            {
                Idventa = v.Idventa,
                EmprendedorId = v.EmprendedorId,
                Fechaventa = v.Fechaventa,
                Totalsiniva = v.Totalsiniva,
                Iva = v.Iva,
                Descuento = v.Descuento,
                Totalconiva = v.Totalconiva,
                CostoEnvio = costo,
                TotalAPagar = v.Totalconiva + costo,
                Estadopago = v.Estadopago,
                EstadoPedido = EstadoPedido.Mostrar(e?.Estadoenvio)
            };
        }).ToList();

        return new PagedResultDto<VentaListadoDto> { Total = total, Pagina = pagina, Tamano = tamano, Items = items };
    }
}
