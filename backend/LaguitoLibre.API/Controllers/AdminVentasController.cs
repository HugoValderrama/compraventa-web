using LaguitoLibre.API.Features;
using LaguitoLibre.API.DTOs.Common;
using LaguitoLibre.API.DTOs.Compras;
using LaguitoLibre.API.DTOs.Pedidos;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

[ApiController]
[Route("api/admin/ventas")]
[Authorize(Roles = Roles.Admin)]
public class AdminVentasController : ControllerBase
{
    private readonly AdminVentaService _ventas;
    public AdminVentasController(AdminVentaService ventas) => _ventas = ventas;

    // GET: api/admin/ventas?clienteId=&emprendedorId=&desde=&hasta=&estadoPago=&estadoEnvio=&transporte=&pagina=&tamano=
    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<PedidoListadoItemDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> Listar([FromQuery] AdminFiltroVentasDto filtro) =>
        Ok(await _ventas.ListarAsync(filtro));

    // GET: api/admin/ventas/12
    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(PedidoDetalleDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Detalle(int id) =>
        this.ToActionResult(await _ventas.ObtenerAsync(id));

    // PUT: api/admin/ventas/12/estado-pago   body: { "estado": "Pagada" }
    [HttpPut("{id:int}/estado-pago")]
    public async Task<IActionResult> CambiarEstadoPago(int id, [FromBody] CambiarEstadoDto dto) =>
        this.ToActionResult(await _ventas.CambiarEstadoPagoAsync(id, dto));

    // PUT: api/admin/ventas/12/estado-envio   body: { "estado": "En reparto" }
    [HttpPut("{id:int}/estado-envio")]
    public async Task<IActionResult> CambiarEstadoEnvio(int id, [FromBody] CambiarEstadoDto dto) =>
        this.ToActionResult(await _ventas.CambiarEstadoEnvioAsync(id, dto));

    // PUT: api/admin/ventas/12/despacho
    [HttpPut("{id:int}/despacho")]
    public async Task<IActionResult> ActualizarDespacho(int id, [FromBody] ActualizarDespachoDto dto) =>
        this.ToActionResult(await _ventas.ActualizarDespachoAsync(id, dto));

    // DELETE: api/admin/ventas/12   (solo ventas canceladas)
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var r = await _ventas.EliminarAsync(id);
        return r.Status == ResultStatus.Ok ? NoContent() : this.ToActionResult(r);
    }
}
