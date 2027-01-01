using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Common;
using LaguitoLibre.API.DTOs.Compras;
using LaguitoLibre.API.DTOs.Pedidos;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

/// <summary>Casos de uso del ADMINISTRADOR sobre todas las ventas/pedidos.</summary>
public class AdminVentaService
{
    private readonly AppDbContext _context;
    private readonly PedidoDetalleService _detalle;
    private readonly PedidoListadoService _listado;
    private readonly DespachoService _despachos;

    public AdminVentaService(AppDbContext context, PedidoDetalleService detalle,
        PedidoListadoService listado, DespachoService despachos)
    { _context = context; _detalle = detalle; _listado = listado; _despachos = despachos; }

    public Task<PagedResultDto<PedidoListadoItemDto>> ListarAsync(AdminFiltroVentasDto f) =>
        _listado.ListarAsync(new FiltroPedidos(f.EmprendedorId, f.ClienteId, f.Desde, f.Hasta,
            f.EstadoPago, f.EstadoEnvio, f.Transporte, f.Pagina, f.Tamano));

    public Task<ServiceResult<PedidoDetalleDto>> ObtenerAsync(int id) => DetalleAsync(id);

    // Pendiente->Pagada, Pendiente->Cancelada, Pagada->Cancelada. Cancelar devuelve el stock.
    public async Task<ServiceResult<PedidoDetalleDto>> CambiarEstadoPagoAsync(int id, CambiarEstadoDto dto)
    {
        var venta = await _context.Venta.FirstOrDefaultAsync(v => v.Idventa == id);
        if (venta == null) return ServiceResult<PedidoDetalleDto>.NotFound("Venta no encontrada.");

        var nuevo = dto.Estado.Trim();
        if (nuevo is not ("Pendiente" or "Pagada" or "Cancelada"))
            return ServiceResult<PedidoDetalleDto>.BadRequest("Estado inválido. Usa: Pendiente, Pagada o Cancelada.");

        var permitido = (venta.Estadopago, nuevo) switch
        {
            ("Pendiente", "Pagada") or ("Pendiente", "Cancelada") or ("Pagada", "Cancelada") => true,
            _ => false
        };
        if (!permitido)
            return ServiceResult<PedidoDetalleDto>.Conflict($"No se puede pasar de '{venta.Estadopago}' a '{nuevo}'.");

        // Stock a reponer si se cancela: fila -> (stock antes, unidades a devolver)
        var reposicion = new Dictionary<Contiene, (int Antes, int Cantidad)>();

        if (nuevo == "Cancelada")
        {
            var entregado = await (from r in _context.Requiere
                                   where r.VentaId == id
                                   join d in _context.Despacho on r.DespachoId equals d.Idseguimiento
                                   select d.Estadoenvio).FirstOrDefaultAsync() == "Entregado";
            if (entregado)
                return ServiceResult<PedidoDetalleDto>.Conflict("No se puede cancelar un pedido ya entregado (usa una devolución).");

            // Inventario con mas unidades de ese producto/variante (varias lineas pueden caer en la misma fila)
            foreach (var l in await _context.Compra.Where(c => c.VentaId == id).ToListAsync())
            {
                var fila = await _context.Contiene
                    .Where(c => c.ProductoId == l.ProductoId && c.VarianteId == l.VarianteId)
                    .OrderByDescending(c => c.Stock).FirstOrDefaultAsync();
                if (fila == null) continue;

                reposicion[fila] = reposicion.TryGetValue(fila, out var previo)
                    ? (previo.Antes, previo.Cantidad + l.Cantidad)
                    : (fila.Stock, l.Cantidad);
            }
        }

        await using var tx = await _context.Database.BeginTransactionAsync();
        try
        {
            venta.Estadopago = nuevo;
            await _context.SaveChangesAsync();

            // Un trigger de la BD tambien puede devolver el stock al cancelar. Para no devolverlo dos
            // veces, se recarga la fila: si el valor no cambio, el trigger no actuo y se repone aqui.
            foreach (var (fila, rep) in reposicion)
            {
                await _context.Entry(fila).ReloadAsync();
                if (fila.Stock == rep.Antes)
                    fila.Stock = rep.Antes + rep.Cantidad;
            }
            if (reposicion.Count > 0) await _context.SaveChangesAsync();

            await tx.CommitAsync();
        }
        catch (DbUpdateException ex)
        { Console.Error.WriteLine(ex);
            await tx.RollbackAsync();
            return ServiceResult<PedidoDetalleDto>.Conflict("No se pudo actualizar la venta.");
        }

        return await DetalleAsync(id);
    }

    public async Task<ServiceResult<PedidoDetalleDto>> CambiarEstadoEnvioAsync(int id, CambiarEstadoDto dto)
    {
        var r = await _despachos.CambiarEstadoAsync(id, dto.Estado);
        return r.Ok ? await DetalleAsync(id) : r.ToFailure<PedidoDetalleDto>();
    }

    public async Task<ServiceResult<PedidoDetalleDto>> ActualizarDespachoAsync(int id, ActualizarDespachoDto dto)
    {
        var r = await _despachos.ActualizarDatosAsync(id, dto);
        return r.Ok ? await DetalleAsync(id) : r.ToFailure<PedidoDetalleDto>();
    }

    // Solo ventas canceladas
    public async Task<ServiceResult<bool>> EliminarAsync(int id)
    {
        var venta = await _context.Venta.FirstOrDefaultAsync(v => v.Idventa == id);
        if (venta == null) return ServiceResult<bool>.NotFound("Venta no encontrada.");
        if (venta.Estadopago != "Cancelada")
            return ServiceResult<bool>.Conflict("Solo se pueden eliminar ventas canceladas.");

        // Se borran explicitamente los dependientes: funciona haya o no ON DELETE CASCADE en la BD.
        var requiere = await _context.Requiere.Where(x => x.VentaId == id).ToListAsync();
        var despachoIds = requiere.Select(x => x.DespachoId).ToList();
        var despachos = await _context.Despacho.Where(d => despachoIds.Contains(d.Idseguimiento)).ToListAsync();
        var compras = await _context.Compra.Where(c => c.VentaId == id).ToListAsync();
        var adquiere = await _context.Adquiere.Where(a => a.VentaId == id).ToListAsync();

        _context.Requiere.RemoveRange(requiere);
        _context.Compra.RemoveRange(compras);
        _context.Adquiere.RemoveRange(adquiere);
        _context.Despacho.RemoveRange(despachos);
        _context.Venta.Remove(venta);
        try { await _context.SaveChangesAsync(); }
        catch (DbUpdateException ex)
        { Console.Error.WriteLine(ex); return ServiceResult<bool>.Conflict("No se pudo eliminar la venta."); }

        return ServiceResult<bool>.Ok(true);
    }

    private async Task<ServiceResult<PedidoDetalleDto>> DetalleAsync(int id)
    {
        var d = await _detalle.ObtenerAsync(id);
        return d == null
            ? ServiceResult<PedidoDetalleDto>.NotFound("Venta no encontrada.")
            : ServiceResult<PedidoDetalleDto>.Ok(d);
    }
}
