using System.Security.Claims;

namespace LaguitoLibre.API.Features;

// Nombres de rol tal como los entrega AuthController (claim ClaimTypes.Role del JWT).
// La comparación de roles distingue mayúsculas: deben ser idénticos al token.
public static class Roles
{
    public const string Cliente = "Cliente";
    public const string Emprendedor = "Emprendedor";
    public const string Admin = "Administrador";
}

public static class UsuarioActual
{
    // RUN del usuario autenticado, tomado del token.
    public static string? Run(this ClaimsPrincipal user) =>
        user.FindFirst(ClaimTypes.NameIdentifier)?.Value
        ?? user.FindFirst("sub")?.Value
        ?? user.FindFirst("run")?.Value;
}

public static class Fechas
{
    public static DateOnly Hoy() => DateOnly.FromDateTime(DateTime.Today);
}

// Son exactamente los que permite el CHECK de la tabla Venta.
public static class EstadosVenta
{
    public const string Pendiente = "Pendiente";
    public const string Pagada = "Pagada";
    public const string Cancelada = "Cancelada";
}

// Formato de respuesta estándar del curso: { success, message, data, errors }.
public record RespuestaApi(bool Success, string Message, object? Data, List<string>? Errors)
{
    public static RespuestaApi Exito(string mensaje, object? data = null) =>
        new(true, mensaje, data, null);

    public static RespuestaApi Fallo(string mensaje, params string[] errores) =>
        new(false, mensaje, null, errores.Length == 0 ? null : errores.ToList());
}
