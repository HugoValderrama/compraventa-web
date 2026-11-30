using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Features.Catalogo;

public sealed class ParametrosServicios
{
    [FromQuery(Name = "buscar")]
    public string? Buscar { get; set; }

    [FromQuery(Name = "categoriaId")]
    public int? CategoriaId { get; set; }

    [FromQuery(Name = "precioMin")]
    public int? PrecioMin { get; set; }

    [FromQuery(Name = "precioMax")]
    public int? PrecioMax { get; set; }

    [FromQuery(Name = "calificacionMin")]
    public decimal? CalificacionMin { get; set; }

    [FromQuery(Name = "pagina")]
    public int? Pagina { get; set; }

    [FromQuery(Name = "tamanoPagina")]
    public int? TamanoPagina { get; set; }

    [FromQuery(Name = "orden")]
    public string? Orden { get; set; }
}

public sealed class ServicioCatalogoDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public string? Descripcion { get; set; }
    public int PrecioBase { get; set; }
    public int Precio { get; set; }
    public bool EnOferta => Precio < PrecioBase;
    public decimal? Calificacion { get; set; }
    public int TotalResenas { get; set; }
    public int EdadMinima { get; set; }
    public DateOnly FechaPublicacion { get; set; }
    public string EmprendedorId { get; set; } = string.Empty;
    public string TiendaNombre { get; set; } = string.Empty;
    public List<CategoriaCatalogoDto> Categorias { get; set; } = [];
    public List<ComunaServicioDto> Comunas { get; set; } = [];
}

public sealed record ComunaServicioDto(int Id, string Nombre);

public sealed record PaginaServiciosDto(
    IReadOnlyList<ServicioCatalogoDto> Items,
    int Pagina,
    int TamanoPagina,
    long Total,
    long TotalPaginas,
    bool TienePaginaAnterior,
    bool TienePaginaSiguiente,
    IReadOnlyList<CategoriaCatalogoDto> CategoriasDisponibles)
{
    public string Moneda => "CLP";
}
