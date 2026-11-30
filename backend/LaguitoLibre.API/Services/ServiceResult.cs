namespace LaguitoLibre.API.Services;

public enum ResultStatus { Ok, Created, BadRequest, NotFound, Conflict, Unauthorized }

/// <summary>
/// Resultado de un servicio de negocio. Los servicios no conocen HTTP:
/// devuelven este objeto y el controller lo traduce (ver ControllerResultExtensions).
/// </summary>
public class ServiceResult<T>
{
    public ResultStatus Status { get; init; }
    public T? Value { get; init; }
    public string? Mensaje { get; init; }
    public string? Detalle { get; init; }

    public static ServiceResult<T> Ok(T value) => new() { Status = ResultStatus.Ok, Value = value };
    public static ServiceResult<T> Created(T value) => new() { Status = ResultStatus.Created, Value = value };
    public static ServiceResult<T> BadRequest(string mensaje) => new() { Status = ResultStatus.BadRequest, Mensaje = mensaje };
    public static ServiceResult<T> NotFound(string mensaje) => new() { Status = ResultStatus.NotFound, Mensaje = mensaje };
    public static ServiceResult<T> Unauthorized(string mensaje) => new() { Status = ResultStatus.Unauthorized, Mensaje = mensaje };
    public static ServiceResult<T> Conflict(string mensaje, string? detalle = null) =>
        new() { Status = ResultStatus.Conflict, Mensaje = mensaje, Detalle = detalle };
}
