namespace LaguitoLibre.API.DTOs.Usuarios;

public class ActualizarUsuarioRequest
{
    public string Nombre1 { get; set; } = "";

    public string? Nombre2 { get; set; }

    public string Apellido1 { get; set; } = "";

    public string? Apellido2 { get; set; }

    public DateOnly FechaNacimiento { get; set; }

    public List<string> Correos { get; set; } = new();

    public List<string> Telefonos { get; set; } = new();
}