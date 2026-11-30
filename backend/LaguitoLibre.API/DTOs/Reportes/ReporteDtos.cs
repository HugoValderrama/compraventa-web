using LaguitoLibre.API.DTOs.Compras;

namespace LaguitoLibre.API.DTOs.Reportes;

/// <summary>Query de GET /api/reportes/ventas (pagina y tamano se normalizan en el servicio).</summary>
public class ReporteVentasFiltroDto
{
    public DateOnly? Desde { get; set; }
    public DateOnly? Hasta { get; set; }
    public string? Texto { get; set; }
    public string? Transporte { get; set; }
    public int Pagina { get; set; } = 1;
    public int Tamano { get; set; } = 20;
}

public class TotalesReporteDto
{
    public decimal Neto { get; set; }
    public decimal Iva { get; set; }
    public decimal Total { get; set; }
}

public class ReporteVentaItemDto
{
    public int Idventa { get; set; }
    public string ClienteId { get; set; } = string.Empty;
    public string EmprendedorId { get; set; } = string.Empty;
    public DateTime Fechaventa { get; set; }
    public decimal Totalsiniva { get; set; }
    public decimal Iva { get; set; }
    public decimal Descuento { get; set; }
    public decimal Totalconiva { get; set; }
    public string Estadopago { get; set; } = string.Empty;
}

public class ReporteVentasResponseDto
{
    public int Total { get; set; }
    public int Pagina { get; set; }
    public int Tamano { get; set; }
    public TotalesReporteDto Totales { get; set; } = new();
    public List<ReporteVentaItemDto> Items { get; set; } = new();
}

// Datos que consume PdfService (antes los records vivian dentro de PdfService.cs)
public record HistorialVenta(int IdVenta, DateTime Fecha, string Vendedor, int TotalAPagar, string EstadoPago, string EstadoPedido);
public record DevolucionFila(int VentaId, string Producto, string Motivo, int Monto, DateOnly Fecha);
public record BoletaDatosDto(PedidoDetalleDto Detalle, string Cliente, string Vendedor);
public record HistorialDatosDto(string ClienteId, string Cliente, string Rango,
    List<HistorialVenta> Ventas, List<DevolucionFila> Devoluciones);
