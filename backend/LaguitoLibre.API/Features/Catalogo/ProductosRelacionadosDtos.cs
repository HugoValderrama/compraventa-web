namespace LaguitoLibre.API.Features.Catalogo;

public sealed record ProductosRelacionadosDto(
    int ProductoId,
    IReadOnlyList<ProductoCatalogoDto> Items)
{
    public string Moneda => "CLP";
}
