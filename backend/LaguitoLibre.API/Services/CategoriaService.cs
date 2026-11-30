using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Categorias;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

/// <summary>Casos de uso del CRUD de categorías (ADMIN 1).</summary>
public class CategoriaService
{
    private readonly AppDbContext _context;
    public CategoriaService(AppDbContext context) => _context = context;

    public async Task<ServiceResult<List<CategoriaDto>>> ListarAsync()
    {
        var lista = await _context.Categoria
            .AsNoTracking()
            .OrderBy(c => c.Idcategoria)
            .Select(c => new CategoriaDto
            {
                Id = c.Idcategoria,
                Nombre = c.Nombre,
                CategoriaPadreId = c.CategoriapadreId
            })
            .ToListAsync();

        return ServiceResult<List<CategoriaDto>>.Ok(lista);
    }

    public async Task<ServiceResult<CategoriaDto>> ObtenerAsync(int id)
    {
        var cat = await _context.Categoria.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Idcategoria == id);

        return cat == null
            ? ServiceResult<CategoriaDto>.NotFound("Categoría no encontrada.")
            : ServiceResult<CategoriaDto>.Ok(ADto(cat));
    }

    public async Task<ServiceResult<CategoriaDto>> CrearAsync(CategoriaGuardarDto dto)
    {
        var error = await ValidarAsync(dto, null);
        if (error != null) return ServiceResult<CategoriaDto>.BadRequest(error);

        var nueva = new Categoria
        {
            Nombre = dto.Nombre.Trim(),
            CategoriapadreId = dto.CategoriaPadreId
        };
        _context.Categoria.Add(nueva);

        try { await _context.SaveChangesAsync(); }
        catch (DbUpdateException)
        {
            return ServiceResult<CategoriaDto>.BadRequest("No se pudo guardar la categoría. Verifica los datos.");
        }

        return ServiceResult<CategoriaDto>.Created(ADto(nueva));
    }

    public async Task<ServiceResult<CategoriaDto>> ActualizarAsync(int id, CategoriaGuardarDto dto)
    {
        var cat = await _context.Categoria.FirstOrDefaultAsync(c => c.Idcategoria == id);
        if (cat == null) return ServiceResult<CategoriaDto>.NotFound("Categoría no encontrada.");

        var error = await ValidarAsync(dto, id);
        if (error != null) return ServiceResult<CategoriaDto>.BadRequest(error);

        cat.Nombre = dto.Nombre.Trim();
        cat.CategoriapadreId = dto.CategoriaPadreId;

        try { await _context.SaveChangesAsync(); }
        catch (DbUpdateException)
        {
            return ServiceResult<CategoriaDto>.BadRequest("No se pudo guardar la categoría. Verifica los datos.");
        }

        return ServiceResult<CategoriaDto>.Ok(ADto(cat));
    }

    public async Task<ServiceResult<bool>> EliminarAsync(int id)
    {
        var cat = await _context.Categoria.FirstOrDefaultAsync(c => c.Idcategoria == id);
        if (cat == null) return ServiceResult<bool>.NotFound("Categoría no encontrada.");

        // La BD haría CASCADE sobre subcategorías y vínculos; se bloquea para no perder datos.
        if (await _context.Categoria.AnyAsync(c => c.CategoriapadreId == id))
            return ServiceResult<bool>.Conflict("La categoría tiene subcategorías. Elimínalas o muévelas primero.");

        var enUso = await _context.Categoria
            .Where(c => c.Idcategoria == id)
            .AnyAsync(c => c.Producto.Any() || c.Servicio.Any());
        if (enUso)
            return ServiceResult<bool>.Conflict("La categoría tiene productos o servicios asociados.");

        _context.Categoria.Remove(cat);

        try { await _context.SaveChangesAsync(); }
        catch (DbUpdateException)
        {
            // Alguien la usó entre la verificación y el borrado.
            return ServiceResult<bool>.Conflict("No se pudo eliminar: la categoría está en uso.");
        }

        return ServiceResult<bool>.Ok(true);
    }

    // ---------- helpers privados ----------

    private static CategoriaDto ADto(Categoria c) => new()
    {
        Id = c.Idcategoria,
        Nombre = c.Nombre,
        CategoriaPadreId = c.CategoriapadreId
    };

    /// <summary>Devuelve un mensaje de error o null si todo está bien.</summary>
    private async Task<string?> ValidarAsync(CategoriaGuardarDto dto, int? idActual)
    {
        if (string.IsNullOrWhiteSpace(dto.Nombre)) return "El nombre es obligatorio.";
        if (dto.Nombre.Trim().Length > 60) return "El nombre no puede superar 60 caracteres.";

        if (dto.CategoriaPadreId == null) return null;

        var padreId = dto.CategoriaPadreId.Value;
        if (idActual != null && padreId == idActual)
            return "Una categoría no puede ser su propio padre.";

        // Un solo viaje a la BD: mapa id -> padre para detectar existencia y ciclos en memoria.
        var padres = await _context.Categoria.AsNoTracking()
            .ToDictionaryAsync(c => c.Idcategoria, c => c.CategoriapadreId);

        if (!padres.ContainsKey(padreId)) return "La categoría padre no existe.";

        if (idActual != null)
        {
            // Subir por los ancestros del nuevo padre; si aparece la categoría actual, habría un ciclo.
            int? actual = padreId;
            var visitados = new HashSet<int>();
            while (actual != null && visitados.Add(actual.Value))
            {
                if (actual == idActual)
                    return "No puedes mover una categoría dentro de su propia descendencia.";
                actual = padres.GetValueOrDefault(actual.Value);
            }
        }

        return null;
    }
}
