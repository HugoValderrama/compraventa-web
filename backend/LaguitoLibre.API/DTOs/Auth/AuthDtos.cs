using System.ComponentModel.DataAnnotations;

namespace LaguitoLibre.API.DTOs.Auth;

public class RegisterRequestDto
{
    [Required, RegularExpression(@"^\d{7,8}-[\dkK]$", ErrorMessage = "RUN con formato 12345678-9.")]
    public string Run { get; set; } = string.Empty;

    [Required, StringLength(30)] public string Nombre1 { get; set; } = string.Empty;
    [StringLength(30)] public string? Nombre2 { get; set; }
    [Required, StringLength(30)] public string Apellido1 { get; set; } = string.Empty;
    [StringLength(30)] public string? Apellido2 { get; set; }

    [Required, MinLength(6, ErrorMessage = "La clave debe tener al menos 6 caracteres.")]
    public string Clave { get; set; } = string.Empty;

    [Required] public DateOnly Fechanac { get; set; }

    [Required, RegularExpression("^(?i)(cliente|emprendedor)$", ErrorMessage = "tipo: cliente o emprendedor.")]
    public string Tipo { get; set; } = "cliente";
}

public class RegisterResponseDto
{
    public string Mensaje { get; set; } = string.Empty;
    public string Run { get; set; } = string.Empty;
}

public class LoginRequestDto
{
    [Required] public string Run { get; set; } = string.Empty;
    [Required] public string Clave { get; set; } = string.Empty;
}

public class UsuarioSesionDto
{
    public string Id { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public List<string> Roles { get; set; } = new();
}

public class LoginResponseDto
{
    public string Token { get; set; } = string.Empty;
    public UsuarioSesionDto Usuario { get; set; } = new();
}
