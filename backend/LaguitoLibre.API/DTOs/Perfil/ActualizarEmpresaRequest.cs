namespace LaguitoLibre.API.DTOs.Perfil;

public class ActualizarEmpresaRequest
{
    public string Rut { get; set; } = string.Empty;
    public string RazonSocial { get; set; } = string.Empty;
    public string Giro { get; set; } = string.Empty;
    public string? PaginaWeb { get; set; }
    public string? DireccionLocal { get; set; }
    public int? DireccionLocalId { get; set; }
}
