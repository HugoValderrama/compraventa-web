namespace LaguitoLibre.API.Services;

public static class ResultadoOpExtensions
{
    /// <summary>Convierte un ResultadoOp fallido de DespachoService en un ServiceResult de error.</summary>
    public static ServiceResult<T> ToFailure<T>(this ResultadoOp r) => r.Codigo switch
    {
        400 => ServiceResult<T>.BadRequest(r.Mensaje),
        404 => ServiceResult<T>.NotFound(r.Mensaje),
        _ => ServiceResult<T>.Conflict(r.Mensaje)
    };
}
