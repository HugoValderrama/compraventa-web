using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using LaguitoLibre.API.Common;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using LaguitoLibre.API.DTOs.Categorias;

namespace LaguitoLibre.API.Controllers;

[ApiController]
[Authorize(Roles = "Administrador")]
[Route("api/admin/categorias")]
public class AdminCategoriasController : ApiControllerBase
{
    private readonly AppDbContext _context;

    public AdminCategoriasController(AppDbContext context)
    {
        _context = context;
    }

    [HttpPost]
    public async Task<IActionResult> CrearCategoria(
        [FromBody] CrearCategoriaRequest request)
    {
        // Validar nombre obligatorio
        if (string.IsNullOrWhiteSpace(request.Nombre))
        {
            return BadReq("El nombre de la categoría es obligatorio.");
        }

        // Validar espacios al inicio
        if (char.IsWhiteSpace(request.Nombre[0]))
        {
            return BadReq("El nombre no puede comenzar con espacios.");
        }

        string nombre = request.Nombre.Trim();

        // Validar longitud
        if (nombre.Length > 60)
        {
            return BadReq("El nombre no puede superar los 60 caracteres.");
        }

        // Verificar categoría padre
        if (request.CategoriaPadreId.HasValue)
        {
            bool padreExiste = await _context.Categoria.AnyAsync(
                c => c.Idcategoria == request.CategoriaPadreId.Value
            );

            if (!padreExiste)
            {
                return NotFoundMsg("La categoría padre no existe.");
            }
        }

        // Verificar nombre duplicado
        bool existe = await _context.Categoria.AnyAsync(
            c => c.Nombre.ToLower() == nombre.ToLower()
            && c.CategoriapadreId == request.CategoriaPadreId
        );

        if (existe)
        {
            return ConflictMsg("Ya existe una categoría con ese nombre en este nivel.");
        }

        // Crear categoría
        var categoria = new Categoria
        {
            Nombre = nombre,
            CategoriapadreId = request.CategoriaPadreId
        };

        _context.Categoria.Add(categoria);

        // Guardar en PostgreSQL
        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return StatusCode(
                500,
                ApiResponse.Fail("No se pudo crear la categoría.")
            );
        }

        // Respuesta exitosa
        return CreatedOk(
            new CategoriaResponse
            {
                Id = categoria.Idcategoria,
                Nombre = categoria.Nombre,
                CategoriaPadreId = categoria.CategoriapadreId
            },
            "Categoría creada correctamente."
        );
    }
    [HttpPut("{id:int}")]
public async Task<IActionResult> ActualizarCategoria(
    int id,
    [FromBody] ActualizarCategoriaRequest request)
{
    // Buscar categoría
    var categoria = await _context.Categoria
        .FirstOrDefaultAsync(c => c.Idcategoria == id);

    if (categoria == null)
    {
        return NotFoundMsg("La categoría no existe.");
    }

    // Validar nombre obligatorio
    if (string.IsNullOrWhiteSpace(request.Nombre))
    {
        return BadReq("El nombre de la categoría es obligatorio.");
    }

    // Validar espacios iniciales
    if (char.IsWhiteSpace(request.Nombre[0]))
    {
        return BadReq("El nombre no puede comenzar con espacios.");
    }

    string nombre = request.Nombre.Trim();

    // Validar longitud
    if (nombre.Length > 60)
    {
        return BadReq("El nombre no puede superar los 60 caracteres.");
    }

    // Verificar que no sea su propio padre
    if (request.CategoriaPadreId == id)
    {
        return BadReq("Una categoría no puede ser su propio padre.");
    }

    // Validar categoría padre
    if (request.CategoriaPadreId.HasValue)
    {
        var categorias = await _context.Categoria
            .AsNoTracking()
            .ToDictionaryAsync(
                c => c.Idcategoria,
                c => c.CategoriapadreId
            );

        if (!categorias.ContainsKey(request.CategoriaPadreId.Value))
        {
            return NotFoundMsg("La categoría padre no existe.");
        }

        // Evitar relaciones circulares
        int? padreActual = request.CategoriaPadreId;

        var visitados = new HashSet<int>();

        while (padreActual.HasValue)
        {
            if (padreActual.Value == id)
            {
                return BadReq(
                    "Una categoría no puede tener como padre a uno de sus descendientes."
                );
            }

            if (!visitados.Add(padreActual.Value))
            {
                return BadReq(
                    "Se detectó una relación circular entre categorías."
                );
            }

            if (!categorias.TryGetValue(
                padreActual.Value, out var siguientePadre))
            {
                return BadReq("La jerarquía de categorías no es válida.");
            }

            padreActual = siguientePadre;
        }
    }

    // Verificar nombre duplicado
    bool existe = await _context.Categoria.AnyAsync(
        c => c.Idcategoria != id
        && c.Nombre.ToLower() == nombre.ToLower()
        && c.CategoriapadreId == request.CategoriaPadreId
    );

    if (existe)
    {
        return ConflictMsg(
            "Ya existe una categoría con ese nombre en este nivel."
        );
    }

    // Actualizar categoría
    categoria.Nombre = nombre;
    categoria.CategoriapadreId = request.CategoriaPadreId;

    try
    {
        await _context.SaveChangesAsync();
    }
    catch (DbUpdateException)
    {
        return StatusCode(
            500,
            ApiResponse.Fail("No se pudo actualizar la categoría.")
        );
    }

    return Success(
        new CategoriaResponse
        {
            Id = categoria.Idcategoria,
            Nombre = categoria.Nombre,
            CategoriaPadreId = categoria.CategoriapadreId
        },
        "Categoría actualizada correctamente."
    );
}
[HttpDelete("{id:int}")]
public async Task<IActionResult> EliminarCategoria(int id)
{
    // Buscar categoría
    var categoria = await _context.Categoria
        .FirstOrDefaultAsync(c => c.Idcategoria == id);

    if (categoria == null)
    {
        return NotFoundMsg("La categoría no existe.");
    }

    // Verificar subcategorías asociadas
    bool tieneSubcategorias = await _context.Categoria
        .AnyAsync(c => c.CategoriapadreId == id);

    if (tieneSubcategorias)
    {
        return ConflictMsg(
            "No se puede eliminar una categoría que posee subcategorías."
        );
    }

    // Verificar productos asociados
    bool tieneProductos = await _context.Categoria
        .AnyAsync(c => c.Idcategoria == id && c.Producto.Any());

    if (tieneProductos)
    {
        return ConflictMsg(
            "No se puede eliminar una categoría que posee productos asociados."
        );
    }

    // Verificar servicios asociados
    bool tieneServicios = await _context.Categoria
        .AnyAsync(c => c.Idcategoria == id && c.Servicio.Any());

    if (tieneServicios)
    {
        return ConflictMsg(
            "No se puede eliminar una categoría que posee servicios asociados."
        );
    }

    // Eliminar categoría
    _context.Categoria.Remove(categoria);

    try
    {
        await _context.SaveChangesAsync();
    }
    catch (DbUpdateException)
    {
        return StatusCode(
            500,
            ApiResponse.Fail("No se pudo eliminar la categoría.")
        );
    }

    return Success(
        new { id = id },
        "Categoría eliminada correctamente."
    );
}
}