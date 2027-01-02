using LaguitoLibre.API.Features;
using System.Security.Claims;
using LaguitoLibre.API.DTOs.Common;
using LaguitoLibre.API.DTOs.Compras;
using LaguitoLibre.API.DTOs.Pedidos;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

// [Authorize] a nivel de clase SIN roles: los roles van por accion. Antes, el rol "emprendedor"
// estaba en la clase y se combinaba (AND) con el de /transportes, bloqueando al administrador.
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PedidosController : ControllerBase
{
    private readonly PedidoService _pedidos;
    public PedidosController(PedidoService pedidos) => _pedidos = pedidos;

    private string Yo => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    // GET: api/pedidos?estadoEnvio=recibido|en preparación|enviado|entregado&desde=&hasta=&estadoPago=&transporte=&pagina=1&tamano=20
    [HttpGet]
    [Authorize(Roles = Roles.Emprendedor)]
    [ProducesResponseType(typeof(PagedResultDto<PedidoListadoItemDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Recibidos([FromQuery] FiltroVentasDto filtro) =>
        Ok(await _pedidos.ListarRecibidosAsync(Yo, filtro));

    // GET: api/pedidos/12
    [HttpGet("{id:int}")]
    [Authorize(Roles = Roles.Emprendedor)]
    [ProducesResponseType(typeof(PedidoDetalleDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Detalle(int id) =>
        this.ToActionResult(await _pedidos.ObtenerAsync(Yo, id));

    // PUT: api/pedidos/12/estado   body: { "estado": "Despachado" }
    [HttpPut("{id:int}/estado")]
    [Authorize(Roles = Roles.Emprendedor)]
    [ProducesResponseType(typeof(PedidoDetalleDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> CambiarEstado(int id, [FromBody] CambiarEstadoDto dto) =>
        this.ToActionResult(await _pedidos.CambiarEstadoAsync(Yo, id, dto));

    // PUT: api/pedidos/12/despacho   body: { "empresaTransporteId": "...", "peso": 2.5, "costoEnvio": 4000 }
    [HttpPut("{id:int}/despacho")]
    [Authorize(Roles = Roles.Emprendedor)]
    [ProducesResponseType(typeof(PedidoDetalleDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> ActualizarDespacho(int id, [FromBody] ActualizarDespachoDto dto) =>
        this.ToActionResult(await _pedidos.ActualizarDespachoAsync(Yo, id, dto));

    // GET: api/pedidos/transportes  (selector del formulario de despacho; emprendedor o administrador)
    [HttpGet("transportes")]
    [Authorize(Roles = Roles.Emprendedor + "," + Roles.Admin)]
    [ProducesResponseType(typeof(List<TransporteDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Transportes() => Ok(await _pedidos.ListarTransportesAsync());
}
