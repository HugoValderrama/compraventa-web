namespace LaguitoLibre.API.DTOs.Reportes;

public record CotizacionLineaPdfDto(string Tipo, string Nombre, int Cantidad, int PrecioUnitario, int Subtotal);

/// <summary>Datos ya resueltos para armar el PDF de una cotización (no es una entidad).</summary>
public class CotizacionPdfDto
{
    public int IdCotizacion { get; set; }
    public DateOnly Fecha { get; set; }
    public DateOnly Validez { get; set; }
    public DateOnly? FechaUltimoAjuste { get; set; }

    /// <summary>Estado de la BD, o "Expirada" si Validez ya pasó (calculado, sin tocar la BD).</summary>
    public string EstadoMostrado { get; set; } = string.Empty;
    public bool Expirada { get; set; }

    public string ClienteId { get; set; } = string.Empty;
    public string ClienteNombre { get; set; } = string.Empty;
    public string EmprendedorId { get; set; } = string.Empty;
    public string EmprendedorNombre { get; set; } = string.Empty;

    public List<CotizacionLineaPdfDto> Lineas { get; set; } = new();
    public int Total { get; set; }
}
