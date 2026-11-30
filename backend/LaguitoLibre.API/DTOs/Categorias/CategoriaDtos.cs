using System.ComponentModel.DataAnnotations;

namespace LaguitoLibre.API.DTOs.Categorias;

public class CategoriaDto
{
    public int Id { get; set; }
    public string Nombre { get; set; } = string.Empty;
    public int? CategoriaPadreId { get; set; }
}

/// <summary>Body de POST y PUT.</summary>
public class CategoriaGuardarDto
{
    [Required(ErrorMessage = "El nombre es obligatorio."), StringLength(60)]
    public string Nombre { get; set; } = string.Empty;
    public int? CategoriaPadreId { get; set; }
}
