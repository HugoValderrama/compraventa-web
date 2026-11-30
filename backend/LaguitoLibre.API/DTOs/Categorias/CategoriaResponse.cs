namespace LaguitoLibre.API.DTOs.Categorias;

public class CategoriaResponse
{
    public int Id { get; set; }

    public string Nombre { get; set; } = string.Empty;

    public int? CategoriaPadreId { get; set; }

    public List<CategoriaResponse> Subcategorias { get; set; } = new();
}