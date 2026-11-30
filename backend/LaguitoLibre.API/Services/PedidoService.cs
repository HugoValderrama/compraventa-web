using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Common;
using LaguitoLibre.API.DTOs.Compras;
using LaguitoLibre.API.DTOs.Pedidos;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

/// <summary>Casos de uso del EMPRENDEDOR sobre los pedidos que recibe.</summary>
public class PedidoService
{
    private readonly AppDbContext _context;
    private readonly PedidoDetalleService _detalle;
    private readonly PedidoListadoService _listado;
    private readonly DespachoService _despachos;

    public PedidoService(AppDbContext context, PedidoDetalleService detalle,
        PedidoListadoService listado, DespachoService despachos)
    { _context = context; _detalle = detalle; _listado = listado; _despachos = despachos; }

    public Task<PagedResultDto<PedidoListadoItemDto>> ListarRecibidosAsync(string emprendedorId, FiltroVentasDto f) =>
        _listado.ListarAsync(new FiltroPedidos(emprendedorId, null, f.Desde, f.Hasta,
            f.EstadoPago, f.EstadoEnvio, f.Transporte, f.Pagina, f.Tamano));

    // Un pedido ajeno responde 404 (no 403) para no revelar que existe.
    public async Task<ServiceResult<PedidoDetalleDto>> ObtenerAsync(string emprendedorId, int idVenta)
    {
        var d = await _detalle.ObtenerAsync(idVenta);
        return d == null || d.EmprendedorId != emprendedorId
            ? ServiceResult<PedidoDetalleDto>.NotFound("Pedido no encontrado.")
            : ServiceResult<PedidoDetalleDto>.Ok(d);
    }

    public async Task<ServiceResult<PedidoDetalleDto>> CambiarEstadoAsync(string emprendedorId, int idVenta, CambiarEstadoDto dto)
    {
        if (!await EsDelVendedorAsync(emprendedorId, idVenta))
            return ServiceResult<PedidoDetalleDto>.NotFound("Pedido no encontrado.");
        return await ConDetalleAsync(await _despachos.CambiarEstadoAsync(idVenta, dto.Estado), idVenta);
    }

    public async Task<ServiceResult<PedidoDetalleDto>> ActualizarDespachoAsync(string emprendedorId, int idVenta, ActualizarDespachoDto dto)
    {
        if (!await EsDelVendedorAsync(emprendedorId, idVenta))
            return ServiceResult<PedidoDetalleDto>.NotFound("Pedido no encontrado.");
        return await ConDetalleAsync(await _despachos.ActualizarDatosAsync(idVenta, dto), idVenta);
    }

    public async Task<List<TransporteDto>> ListarTransportesAsync() =>
        await _context.Empresatransporte.AsNoTracking().OrderBy(t => t.Razonsocial)
            .Select(t => new TransporteDto { Rut = t.Rut, RazonSocial = t.Razonsocial, Telefono = t.Telefonocontacto.ToString() })
            .ToListAsync();

    // ---------------------------------------------------------------
    private Task<bool> EsDelVendedorAsync(string emprendedorId, int idVenta) =>
        _context.Venta.AnyAsync(v => v.Idventa == idVenta && v.EmprendedorId == emprendedorId);

    // Traduce el ResultadoOp de DespachoService y devuelve el detalle actualizado
    private async Task<ServiceResult<PedidoDetalleDto>> ConDetalleAsync(ResultadoOp r, int idVenta)
    {
        if (r.Ok)
        {
            var detalle = await _detalle.ObtenerAsync(idVenta);
            return detalle == null
                ? ServiceResult<PedidoDetalleDto>.NotFound("Pedido no encontrado.")
                : ServiceResult<PedidoDetalleDto>.Ok(detalle);
        }
        return r.Codigo switch
        {
            400 => ServiceResult<PedidoDetalleDto>.BadRequest(r.Mensaje),
            404 => ServiceResult<PedidoDetalleDto>.NotFound(r.Mensaje),
            _ => ServiceResult<PedidoDetalleDto>.Conflict(r.Mensaje)
        };
    }
}
