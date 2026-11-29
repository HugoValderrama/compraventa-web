using LaguitoLibre.API.DTOs.Categorias;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaguitoLibre.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CategoriasController : ControllerBase
{
    private readonly CategoriaService _servicio;
    public CategoriasController(CategoriaService servicio) => _servicio = servicio;

    // GET: api/categorias  (público, lista plana; el front arma el árbol)
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll()
        => this.ToActionResult(await _servicio.ListarAsync());

    // GET: api/categorias/5
    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<IActionResult> GetById(int id)
        => this.ToActionResult(await _servicio.ObtenerAsync(id));

    // POST: api/categorias
    [HttpPost]
    [Authorize(Roles = "administrador")]
    public async Task<IActionResult> Create([FromBody] CategoriaGuardarDto dto)
        => this.ToActionResult(await _servicio.CrearAsync(dto));

    // PUT: api/categorias/5
    [HttpPut("{id:int}")]
    [Authorize(Roles = "administrador")]
    public async Task<IActionResult> Update(int id, [FromBody] CategoriaGuardarDto dto)
        => this.ToActionResult(await _servicio.ActualizarAsync(id, dto));

    // DELETE: api/categorias/5  -> 204 | 404 | 409
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "administrador")]
    public async Task<IActionResult> Delete(int id)
    {
        var respuesta = this.ToActionResult(await _servicio.EliminarAsync(id));
        // El éxito del servicio se mapea a 200; el contrato pide 204 sin cuerpo.
        return respuesta is OkObjectResult or OkResult ? NoContent() : respuesta;
    }
}
