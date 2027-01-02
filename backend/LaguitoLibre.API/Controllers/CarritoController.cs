using System.Security.Claims;
using System.ComponentModel.DataAnnotations;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Roles = LaguitoLibre.API.Features.Roles;
using LaguitoLibre.API.Models;

namespace LaguitoLibre.API.Controllers;

public class CarritoAgregarDto
{
    [Required] public int ProductoId { get; set; }
    public int? VarianteId { get; set; }
    [Range(1, 1000)] public int Cantidad { get; set; } = 1;
}

public class CarritoCantidadDto
{
    [Range(1, 1000)] public int Cantidad { get; set; }
}

[ApiController]
[Route("api/carrito")]
[Authorize(Roles = Roles.Cliente)]
public class CarritoController : ControllerBase
{
    private readonly AppDbContext _context;
    public CarritoController(AppDbContext context) => _context = context;

    private string ClienteId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    // GET api/carrito
    [HttpGet]
    public async Task<IActionResult> Listar()
    {
        var items = await _context.Carrito.AsNoTracking()
            .Where(c => c.ClienteId == ClienteId).OrderBy(c => c.Iditem).ToListAsync();
        if (items.Count == 0) return Ok(new List<object>());

        var prodIds = items.Select(i => i.ProductoId).Distinct().ToList();
        var varIds = items.Where(i => i.VarianteId != null).Select(i => i.VarianteId!.Value).Distinct().ToList();
        var ahora = DateTime.UtcNow;

        var productos = await _context.Producto.AsNoTracking()
            .Where(p => prodIds.Contains(p.Idbien)).ToDictionaryAsync(p => p.Idbien);
        var variantes = await _context.Varianteproducto.AsNoTracking()
            .Where(v => varIds.Contains(v.Idvariante)).ToDictionaryAsync(v => v.Idvariante);
        var stocks = await _context.Contiene.AsNoTracking()
            .Where(c => prodIds.Contains(c.ProductoId)).ToListAsync();
        var ofertas = await _context.Rebaja
            .Where(r => prodIds.Contains(r.ProductoId) && r.Activo == true
                        && r.Oferta.Fechainicio <= ahora && r.Oferta.Fechafin >= ahora)
            .GroupBy(r => r.ProductoId)
            .Select(g => new { g.Key, Precio = g.Min(x => x.Precio) })
            .ToDictionaryAsync(x => x.Key, x => x.Precio);

        // Mismo cálculo de precio que CheckoutService.CargarLineasAsync
        return Ok(items.Select(i =>
        {
            var prod = productos[i.ProductoId];
            var v = i.VarianteId != null ? variantes[i.VarianteId.Value] : null;
            int precio = v != null ? v.Preciovariante
                    : ofertas.TryGetValue(i.ProductoId, out var po) ? po : prod.Precio;
            var stock = stocks.FirstOrDefault(s => s.InventarioId == i.InventarioId
                && s.ProductoId == i.ProductoId && s.VarianteId == i.VarianteId)?.Stock ?? 0;
            var variante = v == null ? null
                : string.Join(" · ", new[] { v.Talla, v.Color, v.Material }.Where(x => !string.IsNullOrWhiteSpace(x)));
            return new
            {
                id = i.Iditem, productoId = i.ProductoId, varianteId = i.VarianteId,
                nombre = prod.Nombre, variante, sku = v?.Sku, emprendedorId = prod.EmprendedorId,
                precio, cantidad = i.Cantidad, stock
            };
        }));
    }

    // POST api/carrito  { productoId, varianteId?, cantidad }  (suma si ya estaba)
    [HttpPost]
    public async Task<IActionResult> Agregar([FromBody] CarritoAgregarDto dto)
    {
        var prod = await _context.Producto.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Idbien == dto.ProductoId && p.Activo);
        if (prod == null) return NotFound(new { error = "Producto no disponible." });
        if (prod.EmprendedorId == ClienteId)
            return Conflict(new { error = "No puedes comprar tu propio producto." });

        var fila = await _context.Contiene
            .Where(c => c.ProductoId == dto.ProductoId && c.VarianteId == dto.VarianteId)
            .OrderByDescending(c => c.Stock).FirstOrDefaultAsync();
        if (fila == null) return NotFound(new { error = "Producto o variante no disponible." });

        var item = await _context.Carrito.FirstOrDefaultAsync(c =>
            c.ClienteId == ClienteId && c.ProductoId == dto.ProductoId &&
            c.VarianteId == dto.VarianteId && c.InventarioId == fila.InventarioId);

        var total = (item?.Cantidad ?? 0) + dto.Cantidad;
        if (total > fila.Stock)
            return Conflict(new { error = $"Stock insuficiente (disponible: {fila.Stock})." });

        if (item == null)
        {
            item = new Carrito
            {
                ClienteId = ClienteId, ProductoId = dto.ProductoId,
                VarianteId = dto.VarianteId, InventarioId = fila.InventarioId, Cantidad = total
            };
            _context.Carrito.Add(item);
        }
        else item.Cantidad = total;

        await _context.SaveChangesAsync();
        return StatusCode(201, new { id = item.Iditem, cantidad = item.Cantidad });
    }

    // PUT api/carrito/5  { cantidad }
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Cambiar(int id, [FromBody] CarritoCantidadDto dto)
    {
        var item = await _context.Carrito.FirstOrDefaultAsync(c => c.Iditem == id && c.ClienteId == ClienteId);
        if (item == null) return NotFound(new { error = "Ítem no encontrado." });

        var stock = await _context.Contiene
            .Where(c => c.ProductoId == item.ProductoId && c.VarianteId == item.VarianteId && c.InventarioId == item.InventarioId)
            .Select(c => (int?)c.Stock).FirstOrDefaultAsync() ?? 0;
        if (dto.Cantidad > stock)
            return Conflict(new { error = $"Stock insuficiente (disponible: {stock})." });

        item.Cantidad = dto.Cantidad;
        await _context.SaveChangesAsync();
        return Ok(new { id = item.Iditem, cantidad = item.Cantidad });
    }

    // DELETE api/carrito/5
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Quitar(int id)
    {
        var item = await _context.Carrito.FirstOrDefaultAsync(c => c.Iditem == id && c.ClienteId == ClienteId);
        if (item == null) return NotFound(new { error = "Ítem no encontrado." });
        _context.Carrito.Remove(item);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    // DELETE api/carrito  (vaciar)
    [HttpDelete]
    public async Task<IActionResult> Vaciar()
    {
        _context.Carrito.RemoveRange(_context.Carrito.Where(c => c.ClienteId == ClienteId));
        await _context.SaveChangesAsync();
        return NoContent();
    }
}