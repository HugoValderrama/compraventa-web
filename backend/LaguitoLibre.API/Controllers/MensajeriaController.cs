using System.Security.Claims;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class MensajeriaController : ControllerBase
{
    private readonly AppDbContext _context;

    public MensajeriaController(AppDbContext context) => _context = context;

    public record EnviarMensajeDto(string Texto);

    private string? ObtenerRunUsuario() => User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? User.FindFirstValue("sub") ?? User.FindFirstValue("run") ?? User.FindFirstValue("Run");

    private static string FormatearNombreUsuario(Usuario? usuario, string fallback)
    {
        if (usuario == null) return fallback;
        var nombre = $"{usuario.Nombre1} {usuario.Apellido1}".Trim();
        return string.IsNullOrEmpty(nombre) ? fallback : nombre;
    }

    private static string FormatearFecha(DateTime fecha) =>
        DateTime.SpecifyKind(fecha, DateTimeKind.Local).ToUniversalTime().ToString("O");

    [HttpGet]
    public async Task<IActionResult> GetConversaciones(CancellationToken cancellationToken)
    {
        var run = ObtenerRunUsuario();
        if (string.IsNullOrEmpty(run))
            return Unauthorized(new { mensaje = "No se pudo identificar el RUN del usuario en el token." });

        // Venta identifica a los participantes; Mensaje contiene emisor, receptor y venta.
        var ventas = await _context.Venta.AsNoTracking()
            .Where(v => v.ClienteId == run || v.EmprendedorId == run)
            .Include(v => v.Cliente).ThenInclude(c => c.Usuario)
            .Include(v => v.Emprendedor).ThenInclude(e => e.Usuario)
            .Include(v => v.Emprendedor).ThenInclude(e => e.Empresa)
            .Include(v => v.Mensaje.Where(m => m.EmisorId == run || m.ReceptorId == run))
            .OrderByDescending(v => v.Fechaventa).ThenByDescending(v => v.Idventa)
            .ToListAsync(cancellationToken);

        var resultado = new List<object>();
        foreach (var venta in ventas)
        {
            var soyCliente = venta.ClienteId == run;
            var contactoRun = soyCliente ? venta.EmprendedorId : venta.ClienteId;
            var contactoRol = soyCliente ? "emprendedor" : "cliente";
            var contactoNombre = soyCliente
                ? venta.Emprendedor.Empresa?.Razonsocial
                    ?? FormatearNombreUsuario(venta.Emprendedor.Usuario, $"Emprendedor (Pedido #{venta.Idventa})")
                : FormatearNombreUsuario(venta.Cliente.Usuario, $"Cliente (Pedido #{venta.Idventa})");

            var mensajes = venta.Mensaje
                .Where(m => (m.EmisorId == run && m.ReceptorId == contactoRun)
                    || (m.EmisorId == contactoRun && m.ReceptorId == run))
                .OrderBy(m => m.Fechaenvio).ThenBy(m => m.Idmensaje)
                .Select(m => new
                {
                    id = $"msg-{m.Idmensaje}", mensajeId = m.Idmensaje,
                    autor = m.EmisorId == run ? "yo" : "contacto",
                    texto = m.Contenido, fecha = FormatearFecha(m.Fechaenvio), leido = m.Leido,
                }).ToList();

            var ultimoLeidoContacto = mensajes.LastOrDefault(m => m.autor == "contacto" && m.leido);
            var ultimoMensaje = mensajes.LastOrDefault();
            var leidoHasta = ultimoMensaje?.autor == "yo" ? ultimoMensaje.id : ultimoLeidoContacto?.id;
            resultado.Add(new
            {
                id = $"venta-{venta.Idventa}", ventaId = venta.Idventa,
                contacto = new { nombre = $"{contactoNombre} · Pedido #{venta.Idventa}", rol = contactoRol },
                leidoHasta, mensajes,
            });
        }
        return Ok(resultado);
    }

    [HttpPost("ventas/{ventaId:int}/mensajes")]
    public async Task<IActionResult> EnviarMensaje(
        int ventaId, [FromBody] EnviarMensajeDto dto, CancellationToken cancellationToken)
    {
        var run = ObtenerRunUsuario();
        if (string.IsNullOrEmpty(run))
            return Unauthorized(new { mensaje = "Token inválido." });
        var texto = dto?.Texto?.Trim() ?? "";
        if (string.IsNullOrEmpty(texto))
            return BadRequest(new { mensaje = "Escribe un mensaje antes de enviarlo." });
        if (texto.Length > 500)
            return BadRequest(new { mensaje = "El mensaje puede tener hasta 500 caracteres." });

        var venta = await _context.Venta.AsNoTracking()
            .FirstOrDefaultAsync(v => v.Idventa == ventaId, cancellationToken);
        if (venta == null)
            return NotFound(new { mensaje = "La venta indicada no existe." });
        if (venta.ClienteId != run && venta.EmprendedorId != run)
            return Forbid();

        var receptorRun = venta.ClienteId == run ? venta.EmprendedorId : venta.ClienteId;
        if (receptorRun == run)
            return BadRequest(new { mensaje = "No puedes enviarte mensajes a ti mismo." });

        var nuevoMensaje = new Mensaje
        {
            Contenido = texto,
            Fechaenvio = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified),
            Leido = false,
            EmisorId = run,
            ReceptorId = receptorRun,
            VentaId = venta.Idventa,
        };
        _context.Mensaje.Add(nuevoMensaje);
        await _context.SaveChangesAsync(cancellationToken);
        return Ok(new
        {
            id = $"msg-{nuevoMensaje.Idmensaje}", mensajeId = nuevoMensaje.Idmensaje,
            autor = "yo", texto = nuevoMensaje.Contenido,
            fecha = FormatearFecha(nuevoMensaje.Fechaenvio), leido = nuevoMensaje.Leido,
        });
    }

    [HttpPut("ventas/{ventaId:int}/leer")]
    public async Task<IActionResult> MarcarLeida(int ventaId, CancellationToken cancellationToken)
    {
        var run = ObtenerRunUsuario();
        if (string.IsNullOrEmpty(run))
            return Unauthorized(new { mensaje = "Token inválido." });
        var venta = await _context.Venta.AsNoTracking()
            .FirstOrDefaultAsync(v => v.Idventa == ventaId, cancellationToken);
        if (venta == null)
            return NotFound(new { mensaje = "La venta indicada no existe." });
        if (venta.ClienteId != run && venta.EmprendedorId != run)
            return Forbid();

        var contactoRun = venta.ClienteId == run ? venta.EmprendedorId : venta.ClienteId;
        var actualizados = await _context.Mensaje
            .Where(m => m.VentaId == ventaId && m.ReceptorId == run
                && m.EmisorId == contactoRun && !m.Leido)
            .ExecuteUpdateAsync(setters => setters.SetProperty(m => m.Leido, true), cancellationToken);
        return Ok(new { actualizados });
    }
}
