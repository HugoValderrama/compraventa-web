namespace LaguitoLibre.API.DTOs.Usuarios;

public class UsuarioResponse
{
    public string Run { get; set; } = string.Empty;

    public string Nombre1 { get; set; } = string.Empty;

    public string? Nombre2 { get; set; }

    public string Apellido1 { get; set; } = string.Empty;

    public string? Apellido2 { get; set; }

    public DateOnly FechaNacimiento { get; set; }

    public DateOnly FechaRegistro { get; set; }

    public bool EsCliente { get; set; }

    public bool EsEmprendedor { get; set; }

    public List<string> Roles { get; set; } = new();

    public List<string> Correos { get; set; } = new();

    public List<string> Telefonos { get; set; } = new();
}