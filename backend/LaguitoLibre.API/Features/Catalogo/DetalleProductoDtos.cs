using System.Text.Json;

namespace LaguitoLibre.API.Features.Catalogo;

public sealed record DetalleProductoDto(
    ProductoCatalogoDto Producto,
    DateOnly? FechaFin,
    JsonElement Caracteristicas,
    IReadOnlyList<VarianteProductoDetalleDto> Variantes)
{
    public string Moneda => "CLP";
}

public sealed record VarianteProductoDetalleDto(
    int Id,
    string Sku,
    string? Talla,
    string? Color,
    string? Material,
    int PrecioVariante,
    long StockDisponible)
{
    public bool Disponible => StockDisponible > 0;
}
