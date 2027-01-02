using LaguitoLibre.API.Features;
using System.Security.Claims;
using LaguitoLibre.API.DTOs.Checkout;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = Roles.Cliente)]
public class CheckoutController : ControllerBase
{
    private readonly CheckoutService _checkout;
    public CheckoutController(CheckoutService checkout) => _checkout = checkout;

    private string ClienteId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    // GET: api/checkout/costo-envio  (estimacion sobre el carrito actual, por vendedor)
    [HttpGet("costo-envio")]
    [ProducesResponseType(typeof(CostoEnvioResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> CostoEnvio() =>
        this.ToActionResult(await _checkout.CalcularCostoEnvioAsync(ClienteId));

    // POST: api/checkout  (crea UNA venta por cada vendedor presente en el carrito)
    [HttpPost]
    [ProducesResponseType(typeof(CheckoutResponseDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Checkout([FromBody] CheckoutRequestDto req) =>
        this.ToActionResult(await _checkout.ProcesarCompraAsync(ClienteId, req));

    // POST: api/checkout/servicio  (contrata servicios de UN solo vendedor)
    [HttpPost("servicio")]
    [ProducesResponseType(typeof(CheckoutServicioResponseDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> CheckoutServicio([FromBody] CheckoutServicioRequestDto req) =>
        this.ToActionResult(await _checkout.ProcesarServicioAsync(ClienteId, req));
}
