using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

// Subida de fotos de productos.
// El archivo se guarda en {ContentRoot}/uploads/fotos y se sirve en /uploads/fotos/... (ver Program.cs).
// El producto NO guarda el archivo: solo la URL que devuelve este endpoint
// (ProductoEntrada.Fotos -> producto.caracteristicas.fotos), así que el resto del backend no cambia.
[Route("api")]
public class UploadsController : EmprendedorControllerBase
{
    private const long MaxBytes = 5 * 1024 * 1024; // mismo límite que valida el frontend

    private readonly IWebHostEnvironment _env;

    public UploadsController(AppDbContext db, IWebHostEnvironment env) : base(db)
    {
        _env = env;
    }

    // POST /api/uploads/fotos      multipart/form-data, campo "archivo"
    // -> 200 { "url": "http://localhost:7173/uploads/fotos/3f2a....jpg" }
    [HttpPost("uploads/fotos")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> SubirFoto(IFormFile? archivo)
    {
        var (_, error) = await ExigirEmprendedor();
        if (error != null) return error;

        if (archivo == null || archivo.Length == 0)
            return Invalido(new Dictionary<string, string[]> { ["archivo"] = new[] { "Debes enviar una imagen." } });

        if (archivo.Length > MaxBytes)
            return Invalido(new Dictionary<string, string[]> { ["archivo"] = new[] { "La imagen supera los 5 MB." } });

        // El tipo se decide por los primeros bytes del archivo, no por su nombre ni por el
        // Content-Type que declara el cliente (ambos se pueden falsificar).
        var cabecera = new byte[8];
        int leidos;
        await using (var lectura = archivo.OpenReadStream())
            leidos = await lectura.ReadAtLeastAsync(cabecera, cabecera.Length, throwOnEndOfStream: false);

        var extension = DetectarExtension(cabecera, leidos);
        if (extension == null)
            return Invalido(new Dictionary<string, string[]> { ["archivo"] = new[] { "Solo se permiten imágenes JPG o PNG." } });

        var carpeta = Path.Combine(_env.ContentRootPath, "uploads", "fotos");
        Directory.CreateDirectory(carpeta);

        // Nombre generado por el servidor: nunca se usa el nombre que manda el cliente.
        var nombre = $"{Guid.NewGuid():N}{extension}";
        await using (var destino = System.IO.File.Create(Path.Combine(carpeta, nombre)))
            await archivo.CopyToAsync(destino);

        var url = $"{Request.Scheme}://{Request.Host}/uploads/fotos/{nombre}";
        return Ok(new { url });
    }

    private static string? DetectarExtension(byte[] b, int largo)
    {
        // JPEG: FF D8 FF
        if (largo >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return ".jpg";

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (largo >= 8 &&
            b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47 &&
            b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) return ".png";

        return null;
    }
}
