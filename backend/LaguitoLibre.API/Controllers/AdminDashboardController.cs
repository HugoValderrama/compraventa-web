using LaguitoLibre.API.Features;
using LaguitoLibre.API.DTOs.Dashboard;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Roles = Roles.Admin)]
public class AdminDashboardController : ControllerBase
{
    private readonly AdminDashboardService _servicio;
    public AdminDashboardController(AdminDashboardService servicio) => _servicio = servicio;

    // GET: api/admin/dashboard/comercial?desde=2026-01-01&hasta=2026-11-27
    [HttpGet("comercial")]
    public async Task<IActionResult> Comercial([FromQuery] DashboardFiltroDto filtro)
        => this.ToActionResult(await _servicio.ComercialAsync(filtro));

    // GET: api/admin/dashboard/operativo
    [HttpGet("operativo")]
    public async Task<IActionResult> Operativo([FromQuery] DashboardFiltroDto filtro)
        => this.ToActionResult(await _servicio.OperativoAsync(filtro));

    // GET: api/admin/dashboard/calidad
    [HttpGet("calidad")]
    public async Task<IActionResult> Calidad([FromQuery] DashboardFiltroDto filtro)
        => this.ToActionResult(await _servicio.CalidadAsync(filtro));
}
