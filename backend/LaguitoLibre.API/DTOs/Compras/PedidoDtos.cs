using System.Text.Json.Serialization;

namespace LaguitoLibre.API.DTOs.Compras;

/// <summary>Fila de GET /api/compras (el cliente ve sus propias compras).</summary>
public class VentaListadoDto
{
    public int Idventa { get; set; }
    public string EmprendedorId { get; set; } = string.Empty;
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? ClienteId { get; set; }
    public DateTime Fechaventa { get; set; }
    public decimal Totalsiniva { get; set; }
    public decimal Iva { get; set; }
    public decimal Descuento { get; set; }
    public decimal Totalconiva { get; set; }
    public decimal CostoEnvio { get; set; }
    public decimal TotalAPagar { get; set; }
    public string Estadopago { get; set; } = string.Empty;
    public string EstadoPedido { get; set; } = string.Empty;
}

// Detalle / boleta. Estos records vivian dentro de PedidoDetalleServicio.cs;
// se movieron aqui SIN cambiar su forma (montos int) para no tocar PdfService.
public record LineaDto(string Tipo, int ItemId, string Nombre, string? Variante, int Cantidad, int PrecioUnitario, int Subtotal);
public record PagoDetalleDto(string Tipo, string Nombre, string? UltimosDigitos, string? CodigoTransferencia);
public record DespachoDto(int IdSeguimiento, string Estado, string EstadoMostrado, string EmpresaTransporte,
    string Direccion, DateTime? FechaSalida, DateTime? FechaLlegada, decimal? Peso, int? CostoEnvio);
public record PedidoDetalleDto(int IdVenta, DateTime Fecha, string ClienteId, string EmprendedorId,
    string EstadoPago, string EstadoPedido, int TotalSinIva, int Iva, int Descuento, int TotalConIva,
    int CostoEnvio, int TotalAPagar, string? Descripcion, PagoDetalleDto Pago,
    List<LineaDto> Lineas, DespachoDto? Despacho);
