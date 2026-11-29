namespace LaguitoLibre.API.DTOs.Compras;

/// <summary>Query de GET /api/compras (pagina y tamano se normalizan en el servicio).</summary>
public class ComprasFiltroDto
{
    public DateOnly? Desde { get; set; }
    public DateOnly? Hasta { get; set; }
    public string? EstadoPago { get; set; }
    public int Pagina { get; set; } = 1;
    public int Tamano { get; set; } = 20;
}
