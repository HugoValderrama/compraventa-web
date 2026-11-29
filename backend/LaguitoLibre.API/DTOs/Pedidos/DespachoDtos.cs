using System.ComponentModel.DataAnnotations;

namespace LaguitoLibre.API.DTOs.Pedidos;

/// <summary>Body de PUT /api/pedidos/{id}/despacho y /api/admin/ventas/{id}/despacho.</summary>
public class ActualizarDespachoDto
{
    public string? EmpresaTransporteId { get; set; }   // RUT de la empresa de transporte
    [Range(0.01, 1000)] public decimal? Ancho { get; set; }
    [Range(0.01, 1000)] public decimal? Alto { get; set; }
    [Range(0.01, 1000)] public decimal? Fondo { get; set; }
    [Range(0.01, 100000)] public decimal? Peso { get; set; }
    [Range(0, 10000000)] public int? CostoEnvio { get; set; }
}

public class TransporteDto
{
    public string Rut { get; set; } = string.Empty;
    public string RazonSocial { get; set; } = string.Empty;
    public string? Telefono { get; set; }
}

/// <summary>Fila de GET /api/pedidos y /api/admin/ventas.</summary>
public class PedidoListadoItemDto
{
    public int Idventa { get; set; }
    public string ClienteId { get; set; } = string.Empty;
    public string ClienteNombre { get; set; } = string.Empty;
    public string EmprendedorId { get; set; } = string.Empty;
    public DateTime Fechaventa { get; set; }
    public decimal Totalsiniva { get; set; }
    public decimal Iva { get; set; }
    public decimal Descuento { get; set; }
    public decimal Totalconiva { get; set; }
    public decimal CostoEnvio { get; set; }
    public decimal TotalAPagar { get; set; }
    public string Estadopago { get; set; } = string.Empty;
    public string EstadoPedido { get; set; } = string.Empty;
    public string? EstadoEnvio { get; set; }
    public string? Transporte { get; set; }
}
