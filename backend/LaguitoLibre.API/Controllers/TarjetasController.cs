using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class TarjetasController : ControllerBase
{
    private readonly AppDbContext _context;

    public TarjetasController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/tarjetas/bin/{bin}
    [HttpGet("bin/{bin}")]
    public async Task<IActionResult> ObtenerPorBin(string bin)
    {
        if (string.IsNullOrWhiteSpace(bin) || bin.Length < 6)
            return BadRequest(new { mensaje = "Se requieren al menos 6 dígitos." });

        var prefijo = bin.Substring(0, 6);

        var tarjeta = await _context.Tarjeta
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Bin == prefijo);

        if (tarjeta == null)
            return NotFound(new { mensaje = "BIN no reconocido en la base de datos." });

        return Ok(new
        {
            bin = tarjeta.Bin,
            marca = tarjeta.Marca,
            tipo = tarjeta.Tipo,
            emisor = tarjeta.Emisor
        });
    }
}