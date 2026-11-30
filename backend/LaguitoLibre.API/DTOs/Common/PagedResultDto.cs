namespace LaguitoLibre.API.DTOs.Common;

public class PagedResultDto<T>
{
    public int Total { get; set; }
    public int Pagina { get; set; }
    public int Tamano { get; set; }
    public List<T> Items { get; set; } = new();
}

/// <summary>Filtros comunes de listados (se enlaza con [FromQuery]).</summary>
public class FiltroVentasDto
{
    public DateOnly? Desde { get; set; }
    public DateOnly? Hasta { get; set; }
    public string? EstadoPago { get; set; }
    public string? EstadoEnvio { get; set; }
    public string? Transporte { get; set; }

    [System.ComponentModel.DataAnnotations.Range(1, int.MaxValue)]
    public int Pagina { get; set; } = 1;

    [System.ComponentModel.DataAnnotations.Range(1, 100)]
    public int Tamano { get; set; } = 20;
}

/// <summary>Filtros de /api/admin/ventas.</summary>
public class AdminFiltroVentasDto : FiltroVentasDto
{
    public string? ClienteId { get; set; }
    public string? EmprendedorId { get; set; }
}

/// <summary>Usado en PUT .../estado, .../estado-pago y .../estado-envio.</summary>
public class CambiarEstadoDto
{
    [System.ComponentModel.DataAnnotations.Required(ErrorMessage = "El estado es obligatorio.")]
    public string Estado { get; set; } = string.Empty;
}
