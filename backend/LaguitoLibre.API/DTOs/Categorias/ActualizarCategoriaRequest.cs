namespace LaguitoLibre.API.DTOs.Categorias;

public class ActualizarCategoriaRequest
{
    public string Nombre { get; set; } = string.Empty;

    public int? CategoriaPadreId { get; set; }
}