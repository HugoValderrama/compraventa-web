using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

public static class ControllerResultExtensions
{
    /// <summary>Traduce un ServiceResult a la respuesta HTTP con el mismo formato { mensaje } de siempre.</summary>
    public static IActionResult ToActionResult<T>(this ControllerBase c, ServiceResult<T> r) => r.Status switch
    {
        ResultStatus.Ok => c.Ok(r.Value),
        ResultStatus.Created => c.StatusCode(StatusCodes.Status201Created, r.Value),
        ResultStatus.BadRequest => c.BadRequest(new { mensaje = r.Mensaje }),
        ResultStatus.NotFound => c.NotFound(new { mensaje = r.Mensaje }),
        ResultStatus.Unauthorized => c.Unauthorized(new { mensaje = r.Mensaje }),
        ResultStatus.Conflict => c.Conflict(r.Detalle is null
            ? (object)new { mensaje = r.Mensaje }
            : new { mensaje = r.Mensaje, detalle = r.Detalle }),
        _ => c.StatusCode(StatusCodes.Status500InternalServerError, new { mensaje = "Error interno." })
    };
}
