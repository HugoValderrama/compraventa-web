using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Common;
using LaguitoLibre.API.DTOs.Pedidos;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

public record FiltroPedidos(string? EmprendedorId, string? ClienteId, DateOnly? Desde, DateOnly? Hasta,
    string? EstadoPago, string? EstadoEnvio, string? Transporte, int Pagina, int Tamano);

public class PedidoListadoService
{
    private readonly AppDbContext _ctx;
    public PedidoListadoService(AppDbContext ctx) => _ctx = ctx;

    // Acepta estados de la BD o los que ve el cliente
    private static readonly Dictionary<string, string[]> MapaEstados = new()
    {
        ["en preparación"] = new[] { "En Preparación" },
        ["despachado"] = new[] { "Despachado" },
        ["en reparto"] = new[] { "En reparto" },
        ["enviado"] = new[] { "Despachado", "En reparto" },
        ["entregado"] = new[] { "Entregado" },
    };

    public async Task<PagedResultDto<PedidoListadoItemDto>> ListarAsync(FiltroPedidos f)
    {
        var pagina = Math.Max(1, f.Pagina);
        var tamano = Math.Clamp(f.Tamano, 1, 100);

        var q = from v in _ctx.Venta.AsNoTracking()
                join r in _ctx.Requiere on v.Idventa equals r.VentaId into rj
                from r in rj.DefaultIfEmpty()
                join d in _ctx.Despacho on (int?)r.DespachoId equals (int?)d.Idseguimiento into dj
                from d in dj.DefaultIfEmpty()
                join c in _ctx.Usuario on v.ClienteId equals c.Run
                select new { v, d, Cliente = c.Nombre1 + " " + c.Apellido1 };

        if (!string.IsNullOrWhiteSpace(f.EmprendedorId)) q = q.Where(x => x.v.EmprendedorId == f.EmprendedorId);
        if (!string.IsNullOrWhiteSpace(f.ClienteId)) q = q.Where(x => x.v.ClienteId == f.ClienteId);
        if (f.Desde != null) { var d0 = f.Desde.Value.ToDateTime(TimeOnly.MinValue); q = q.Where(x => x.v.Fechaventa >= d0); }
        if (f.Hasta != null) { var h0 = f.Hasta.Value.AddDays(1).ToDateTime(TimeOnly.MinValue); q = q.Where(x => x.v.Fechaventa < h0); }
        if (!string.IsNullOrWhiteSpace(f.EstadoPago)) q = q.Where(x => x.v.Estadopago == f.EstadoPago);
        if (!string.IsNullOrWhiteSpace(f.Transporte)) q = q.Where(x => x.d != null && x.d.EmpresatransporteId == f.Transporte);

        if (!string.IsNullOrWhiteSpace(f.EstadoEnvio))
        {
            var e = f.EstadoEnvio.Trim().ToLowerInvariant();
            if (e == "recibido") q = q.Where(x => x.d == null);
            else if (MapaEstados.TryGetValue(e, out var lista))
                q = q.Where(x => x.d != null && lista.Contains(x.d.Estadoenvio));
        }

        var total = await q.CountAsync();
        var filas = await q.OrderByDescending(x => x.v.Fechaventa)
            .Skip((pagina - 1) * tamano).Take(tamano)
            .Select(x => new
            {
                x.v.Idventa, x.v.ClienteId, x.Cliente, x.v.EmprendedorId, x.v.Fechaventa,
                x.v.Totalsiniva, x.v.Iva, x.v.Descuento, x.v.Totalconiva, x.v.Estadopago,
                Estadoenvio = x.d != null ? x.d.Estadoenvio : null,
                Costo = x.d != null ? x.d.Costoenvioproyectado : null,
                Transporte = x.d != null ? x.d.EmpresatransporteId : null
            }).ToListAsync();

        var items = filas.Select(x => new PedidoListadoItemDto
        {
            Idventa = x.Idventa, ClienteId = x.ClienteId, ClienteNombre = x.Cliente,
            EmprendedorId = x.EmprendedorId, Fechaventa = x.Fechaventa,
            Totalsiniva = x.Totalsiniva, Iva = x.Iva, Descuento = x.Descuento, Totalconiva = x.Totalconiva,
            CostoEnvio = x.Costo ?? 0, TotalAPagar = x.Totalconiva + (x.Costo ?? 0),
            Estadopago = x.Estadopago, EstadoPedido = EstadoPedido.Mostrar(x.Estadoenvio),
            EstadoEnvio = x.Estadoenvio, Transporte = x.Transporte
        }).ToList();

        return new PagedResultDto<PedidoListadoItemDto> { Total = total, Pagina = pagina, Tamano = tamano, Items = items };
    }
}
