using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Controllers;

[Route("api/empresas-transporte")]
[ApiController]
[Authorize]
public class EmpresasTransporteController : ControllerBase
{
    private readonly AppDbContext _context;

    public EmpresasTransporteController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/empresas-transporte
    [HttpGet]
    public async Task<IActionResult> GetEmpresasTransporte()
    {
        var empresas = await _context.Empresatransporte
            .OrderBy(e => e.Razonsocial)
            .Select(e => new
            {
                rut = e.Rut,
                razonSocial = e.Razonsocial
            })
            .ToListAsync();

        return Ok(empresas);
    }
}
