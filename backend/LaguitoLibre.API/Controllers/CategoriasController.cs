<<<<<<< HEAD
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
=======
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Common;
using LaguitoLibre.API.DTOs.Categorias;
>>>>>>> 47eb94c5de9614d2e5e2ac40d355caa4752b1c23

namespace LaguitoLibre.API.Controllers;

[ApiController]
<<<<<<< HEAD
[AllowAnonymous]
[Route("api/categories")]
public class CategoriasController : ControllerBase
{
    private readonly AppDbContext _db;

    public CategoriasController(AppDbContext db)
    {
        _db = db;
    }

    // GET /api/categories
    [HttpGet]
    public async Task<IActionResult> Listar()
    {
        var categorias = await _db.Categoria
            .AsNoTracking()
            .OrderBy(c => c.Nombre)
            .Select(c => new { id = c.Idcategoria, nombre = c.Nombre, categoriaPadreId = c.CategoriapadreId })
            .ToListAsync();

        return Ok(categorias);
    }
}
=======
[Route("api/categorias")]
public class CategoriasController : ApiControllerBase
{
    private readonly AppDbContext _context;

    public CategoriasController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> ObtenerCategorias()
    {
        var categorias = await _context.Categoria
            .AsNoTracking()
            .OrderBy(c => c.Nombre)
            .Select(c => new CategoriaResponse
            {
                Id = c.Idcategoria,
                Nombre = c.Nombre,
                CategoriaPadreId = c.CategoriapadreId
            })
            .ToListAsync();

        var categoriasPorId = categorias
            .ToDictionary(c => c.Id);

        var categoriasRaiz = new List<CategoriaResponse>();

        foreach (var categoria in categorias)
        {
            if (categoria.CategoriaPadreId.HasValue &&
                categoriasPorId.TryGetValue(
                    categoria.CategoriaPadreId.Value,
                    out var padre))
            {
                padre.Subcategorias.Add(categoria);
            }
            else
            {
                categoriasRaiz.Add(categoria);
            }
        }

        return Success(
            categoriasRaiz,
            "Categorías obtenidas correctamente."
        );
    }
}
>>>>>>> 47eb94c5de9614d2e5e2ac40d355caa4752b1c23
