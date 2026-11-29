namespace LaguitoLibre.API.DTOs.Categorias;

public class CrearCategoriaRequest
{
    public string Nombre { get; set; } = string.Empty;

    public int? CategoriaPadreId { get; set; }
}