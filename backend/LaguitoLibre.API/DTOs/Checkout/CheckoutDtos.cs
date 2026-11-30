using System.ComponentModel.DataAnnotations;

namespace LaguitoLibre.API.DTOs.Checkout;

public class PagoDto : IValidatableObject
{
    [Required] public string Tipo { get; set; } = string.Empty;   // Crédito | Débito | Transferencia | Efectivo
    [Required, StringLength(60)] public string Nombre { get; set; } = string.Empty;
    public string? UltimosDigitos { get; set; }
    public string? CodigoTransferencia { get; set; }
    public string? Bin { get; set; }
    public string? Emisor { get; set; }

    public static readonly string[] TiposValidos = { "Crédito", "Débito", "Transferencia", "Efectivo" };

    public IEnumerable<ValidationResult> Validate(ValidationContext ctx)
    {
        if (!TiposValidos.Contains(Tipo))
            yield return new ValidationResult("Tipo de pago inválido.", new[] { nameof(Tipo) });

        if ((Tipo == "Crédito" || Tipo == "Débito") &&
            (UltimosDigitos is null || UltimosDigitos.Length != 4 || !UltimosDigitos.All(char.IsDigit)))
            yield return new ValidationResult("Debe indicar los 4 últimos dígitos.", new[] { nameof(UltimosDigitos) });

        if (Tipo == "Transferencia" && string.IsNullOrWhiteSpace(CodigoTransferencia))
            yield return new ValidationResult("Debe indicar el código de transferencia.", new[] { nameof(CodigoTransferencia) });
    }
}

public class CheckoutRequestDto
{
    [Required] public PagoDto Pago { get; set; } = new();
    public int? DireccionId { get; set; }   // null = sin despacho
}

public class ItemServicioDto
{
    [Required] public int ServicioId { get; set; }
    [Range(1, 1000)] public int Cantidad { get; set; } = 1;
}

public class CheckoutServicioRequestDto
{
    [Required] public PagoDto Pago { get; set; } = new();
    [Required, MinLength(1, ErrorMessage = "Debe incluir al menos un servicio.")]
    public List<ItemServicioDto> Items { get; set; } = new();
    public int? DireccionId { get; set; }   // null = servicio remoto
}

// ---------- Respuestas ----------
public class EnvioEstimadoDto
{
    public string EmprendedorId { get; set; } = string.Empty;
    public decimal KgFacturables { get; set; }
    public decimal CostoEnvio { get; set; }
}

public class CostoEnvioResponseDto
{
    public List<EnvioEstimadoDto> Envios { get; set; } = new();
    public decimal Total { get; set; }
}

public class VentaCreadaDto
{
    public int IdVenta { get; set; }
    public string EmprendedorId { get; set; } = string.Empty;
    public decimal TotalSinIva { get; set; }
    public decimal Iva { get; set; }
    public decimal Descuento { get; set; }
    public decimal TotalConIva { get; set; }
    public decimal CostoEnvio { get; set; }
    public decimal TotalAPagar { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
    public string EstadoPedido { get; set; } = string.Empty;
}

public class CheckoutResponseDto
{
    public string Mensaje { get; set; } = string.Empty;
    public List<VentaCreadaDto> Ventas { get; set; } = new();
}

public class CheckoutServicioResponseDto
{
    public string Mensaje { get; set; } = string.Empty;
    public int IdVenta { get; set; }
    public string EmprendedorId { get; set; } = string.Empty;
    public decimal TotalSinIva { get; set; }
    public decimal Iva { get; set; }
    public decimal Descuento { get; set; }
    public decimal TotalConIva { get; set; }
    public string EstadoPago { get; set; } = string.Empty;
}
