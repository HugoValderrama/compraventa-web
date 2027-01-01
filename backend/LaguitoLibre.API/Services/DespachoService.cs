using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Pedidos;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

public record ResultadoOp(bool Ok, int Codigo, string Mensaje = "");
public class DespachoService
{
    private static readonly string[] Flujo = { "En Preparación", "Despachado", "En reparto", "Entregado" };
    private readonly AppDbContext _ctx;
    public DespachoService(AppDbContext ctx) => _ctx = ctx;

    private async Task<(Venta? Venta, Despacho? Despacho)> CargarAsync(int idVenta)
    {
        var venta = await _ctx.Venta.FirstOrDefaultAsync(v => v.Idventa == idVenta);
        var desp = await (from r in _ctx.Requiere
                          where r.VentaId == idVenta
                          join d in _ctx.Despacho on r.DespachoId equals d.Idseguimiento
                          select d).FirstOrDefaultAsync();
        return (venta, desp);
    }

    // Solo avanza un paso a la vez: En Preparación -> Despachado -> En reparto -> Entregado
    public async Task<ResultadoOp> CambiarEstadoAsync(int idVenta, string? nuevo)
    {
        var (venta, d) = await CargarAsync(idVenta);
        if (venta == null) return new(false, 404, "Venta no encontrada.");
        if (d == null) return new(false, 409, "Esta venta no tiene despacho.");
        if (venta.Estadopago == "Cancelada") return new(false, 409, "La venta está cancelada.");

        var actual = Array.IndexOf(Flujo, d.Estadoenvio);
        var destino = Array.FindIndex(Flujo, e => string.Equals(e, nuevo?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (destino < 0)
            return new(false, 400, "Estado inválido. Usa: En Preparación, Despachado, En reparto o Entregado.");
        if (actual < 0 || destino != actual + 1)
            return new(false, 409, actual == Flujo.Length - 1
                ? "El pedido ya fue entregado."
                : $"Desde '{d.Estadoenvio}' solo se puede pasar a '{Flujo[actual + 1]}'.");

        var ahora = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        d.Estadoenvio = Flujo[destino];
        if (destino == 1) d.Fechasalida = ahora;
        if (destino == 3) { d.Fechasalida ??= ahora; d.Fechallegada = ahora; }

        try { await _ctx.SaveChangesAsync(); }
        catch (DbUpdateException ex) { Console.Error.WriteLine(ex); return new(false, 409, "No se pudo actualizar el despacho."); }
        return new(true, 200);
    }

    public async Task<ResultadoOp> ActualizarDatosAsync(int idVenta, ActualizarDespachoDto dto)
    {
        var (venta, d) = await CargarAsync(idVenta);
        if (venta == null) return new(false, 404, "Venta no encontrada.");
        if (d == null) return new(false, 409, "Esta venta no tiene despacho.");
        if (d.Estadoenvio == "Entregado") return new(false, 409, "El pedido ya fue entregado y no se puede modificar.");

        if (dto.Ancho <= 0 || dto.Alto <= 0 || dto.Fondo <= 0 || dto.Peso <= 0)
            return new(false, 400, "Ancho, alto, fondo y peso deben ser mayores a 0.");
        if (dto.CostoEnvio < 0) return new(false, 400, "El costo de envío no puede ser negativo.");

        if (!string.IsNullOrWhiteSpace(dto.EmpresaTransporteId))
        {
            if (!await _ctx.Empresatransporte.AnyAsync(t => t.Rut == dto.EmpresaTransporteId))
                return new(false, 400, "La empresa de transporte no existe.");
            d.EmpresatransporteId = dto.EmpresaTransporteId;
        }
        if (dto.Ancho != null) d.Ancho = dto.Ancho;
        if (dto.Alto != null) d.Alto = dto.Alto;
        if (dto.Fondo != null) d.Fondo = dto.Fondo;
        if (dto.Peso != null) d.Peso = dto.Peso;
        if (dto.CostoEnvio != null) d.Costoenvioproyectado = dto.CostoEnvio;

        try { await _ctx.SaveChangesAsync(); }
        catch (DbUpdateException ex) { Console.Error.WriteLine(ex); return new(false, 409, "No se pudo actualizar el despacho."); }
        return new(true, 200);
    }
}