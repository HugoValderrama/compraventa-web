using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Compras;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

public class PedidoDetalleService
{
    private readonly AppDbContext _ctx;
    public PedidoDetalleService(AppDbContext ctx) => _ctx = ctx;

    public async Task<PedidoDetalleDto?> ObtenerAsync(int idVenta)
    {
        var v = await _ctx.Venta.AsNoTracking().FirstOrDefaultAsync(x => x.Idventa == idVenta);
        if (v == null) return null;

        var pago = await _ctx.Metodopago.AsNoTracking()
            .Include(m => m.Bin)
            .FirstAsync(m => m.Idmetodopago == v.MetodopagoId);

        var prods = await (from c in _ctx.Compra
                           where c.VentaId == idVenta
                           join p in _ctx.Producto on c.ProductoId equals p.Idbien
                           join va in _ctx.Varianteproducto on c.VarianteId equals (int?)va.Idvariante into vj
                           from va in vj.DefaultIfEmpty()
                           select new { c.ProductoId, p.Nombre, va.Talla, va.Color, c.Cantidad, c.Preciounitario }
                          ).ToListAsync();

        var servs = await (from a in _ctx.Adquiere
                           where a.VentaId == idVenta
                           join s in _ctx.Servicio on a.ServicioId equals s.Idbien
                           select new { a.ServicioId, s.Nombre, a.Cantidad, a.Preciounitario }
                          ).ToListAsync();

        var lineas = prods.Select(x => new LineaDto("Producto", x.ProductoId, x.Nombre,
                string.Join(" ", new[] { x.Talla, x.Color }.Where(t => !string.IsNullOrEmpty(t))) is { Length: > 0 } s ? s : null,
                x.Cantidad, x.Preciounitario, x.Cantidad * x.Preciounitario))
            .Concat(servs.Select(x => new LineaDto("Servicio", x.ServicioId, x.Nombre, null,
                x.Cantidad, x.Preciounitario, x.Cantidad * x.Preciounitario)))
            .ToList();

        var d = await (from r in _ctx.Requiere
                       where r.VentaId == idVenta
                       join de in _ctx.Despacho on r.DespachoId equals de.Idseguimiento
                       join t in _ctx.Empresatransporte on de.EmpresatransporteId equals t.Rut
                       join di in _ctx.Direccion on de.DireccionId equals di.Iddireccion
                       select new { de, t.Razonsocial, di.Calle, di.Numero, di.Departamento, di.Pasajesector }
                      ).FirstOrDefaultAsync();

        DespachoDto? despacho = null;
        if (d != null)
        {
            var dir = $"{d.Calle} {d.Numero}"
                + (string.IsNullOrEmpty(d.Departamento) ? "" : $", depto {d.Departamento}")
                + (string.IsNullOrEmpty(d.Pasajesector) ? "" : $", {d.Pasajesector}");
            despacho = new DespachoDto(d.de.Idseguimiento, d.de.Estadoenvio, EstadoPedido.Mostrar(d.de.Estadoenvio),
                d.Razonsocial, dir, d.de.Fechasalida, d.de.Fechallegada, d.de.Peso, d.de.Costoenvioproyectado);
        }

        var tipoPago = pago.Bin?.Tipo ?? (pago.Codtransferencia != null ? "Transferencia" : "Efectivo");
        var nombrePago = pago.Bin?.Marca ?? tipoPago;

        var costoEnvio = despacho?.CostoEnvio ?? 0;
        return new PedidoDetalleDto(v.Idventa, v.Fechaventa, v.ClienteId, v.EmprendedorId, v.Estadopago,
            EstadoPedido.Mostrar(despacho?.Estado), v.Totalsiniva, v.Iva, v.Descuento, v.Totalconiva,
            costoEnvio, v.Totalconiva + costoEnvio, v.Descripcion,
            new PagoDetalleDto(tipoPago, nombrePago, pago.Ultimosdigitos?.PadLeft(4, '0'), pago.Codtransferencia?.ToString()),
            lineas, despacho);
    }
}