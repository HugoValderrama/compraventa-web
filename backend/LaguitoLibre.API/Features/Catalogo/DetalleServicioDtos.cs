using System.Text.Json;

namespace LaguitoLibre.API.Features.Catalogo;

public sealed record DetalleServicioDto(
    ServicioCatalogoDto Servicio,
    DateOnly? FechaFin,
    JsonElement Caracteristicas)
{
    public string Moneda => "CLP";
}
