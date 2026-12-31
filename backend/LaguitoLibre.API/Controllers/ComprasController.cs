using Roles = LaguitoLibre.API.Features.Roles;
using System.Security.Claims;
using LaguitoLibre.API.DTOs.Common;
using LaguitoLibre.API.DTOs.Compras;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = Roles.Cliente)]
public class ComprasController : ControllerBase
{
    private readonly CompraClienteService _compras;
    private readonly PedidoDetalleService _detalle;

    public ComprasController(CompraClienteService compras, PedidoDetalleService detalle)
    { _compras = compras; _detalle = detalle; }

    private string ClienteId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    // GET: api/compras?desde=2026-11-01&hasta=2026-11-30&estadoPago=Pagada&pagina=1&tamano=20
    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<VentaListadoDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Historial([FromQuery] ComprasFiltroDto filtro) =>
        Ok(await _compras.ListarAsync(ClienteId, filtro));

    // GET: api/compras/12  (detalle / boleta con seguimiento de despacho)
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Detalle(int id)
    {
        var d = await _detalle.ObtenerAsync(id);
        if (d == null || d.ClienteId != ClienteId) return NotFound(new { mensaje = "Compra no encontrada." });
        return Ok(d);
    }
}
