using LaguitoLibre.API.Features;
using System.Security.Claims;
using LaguitoLibre.API.DTOs.Reportes;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ReportesController : ControllerBase
{
    private readonly ReporteService _reportes;
    private readonly CotizacionReporteService _cotizaciones;
    private readonly PdfService _pdf;

    public ReportesController(ReporteService reportes, CotizacionReporteService cotizaciones, PdfService pdf)
    { _reportes = reportes; _cotizaciones = cotizaciones; _pdf = pdf; }

    private string Yo => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private bool EsAdmin => User.IsInRole("administrador");

    // GET: api/reportes/boleta/12/pdf  (cliente dueño, vendedor de esa venta, o admin)
    [HttpGet("boleta/{id:int}/pdf")]
    public async Task<IActionResult> Boleta(int id)
    {
        var r = await _reportes.ObtenerDatosBoletaAsync(id, Yo, EsAdmin);
        if (r.Status != ResultStatus.Ok) return this.ToActionResult(r);

        var b = r.Value!;
        return File(_pdf.Boleta(b.Detalle, b.Cliente, b.Vendedor), "application/pdf", $"boleta-{id}.pdf");
    }

    // GET: api/reportes/historial/pdf?desde=&hasta=&clienteId=  (clienteId solo lo respeta el admin)
    [HttpGet("historial/pdf")]
    [Authorize(Roles = Roles.Cliente + "," + Roles.Admin)]
    public async Task<IActionResult> Historial([FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta,
        [FromQuery] string? clienteId)
    {
        var r = await _reportes.ObtenerHistorialAsync(Yo, EsAdmin, clienteId, desde, hasta);
        if (r.Status != ResultStatus.Ok) return this.ToActionResult(r);

        var h = r.Value!;
        return File(_pdf.Historial(h.Cliente, h.Rango, h.Ventas, h.Devoluciones),
            "application/pdf", $"historial-{h.ClienteId}.pdf");
    }

    // GET: api/reportes/cotizacion/5/pdf  (cliente dueño, vendedor o admin; ajena = 404)
    [HttpGet("cotizacion/{id:int}/pdf")]
    public async Task<IActionResult> Cotizacion(int id)
    {
        var r = await _cotizaciones.ObtenerAsync(id, Yo, EsAdmin);
        if (r.Status != ResultStatus.Ok) return this.ToActionResult(r);

        return File(_pdf.Cotizacion(r.Value!), "application/pdf", $"cotizacion-{id}.pdf");
    }

    // GET: api/reportes/ventas?desde=&hasta=&texto=&transporte=&pagina=1&tamano=20  (frame 42, solo admin)
    [HttpGet("ventas")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType(typeof(ReporteVentasResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Ventas([FromQuery] ReporteVentasFiltroDto filtro) =>
        Ok(await _reportes.ListarVentasAsync(filtro));
}
