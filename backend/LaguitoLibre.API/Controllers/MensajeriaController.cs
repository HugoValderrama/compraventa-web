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

    public MensajeriaController(AppDbContext context)
    {
        _context = context;
    }

    public record EnviarMensajeDto(string Texto);

    private string? ObtenerRunUsuario()
    {
        return User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? User.FindFirstValue("run")
            ?? User.FindFirstValue("Run");
    }

    private static string FormatearNombreUsuario(Usuario? u, string fallback)
    {
        if (u == null) return fallback;
        var nombre = $"{u.Nombre1} {u.Apellido1}".Trim();
        return string.IsNullOrEmpty(nombre) ? fallback : nombre;
    }

    // GET: api/mensajeria
    [HttpGet]
    public async Task<IActionResult> GetConversaciones()
    {
        var run = ObtenerRunUsuario();
        if (string.IsNullOrEmpty(run))
            return Unauthorized(new { mensaje = "No se pudo identificar el RUN del usuario en el token." });

        var ventas = await _context.Venta
            .Include(v => v.Cliente)
                .ThenInclude(cl => cl.Usuario)
            .Include(v => v.Emprendedor)
                .ThenInclude(e => e.Usuario)
            .Include(v => v.Emprendedor)
                .ThenInclude(e => e.Empresa)
            .Include(v => v.Mensaje)
                .ThenInclude(m => m.Emisor)
            .Where(v =>
                v.ClienteId == run ||
                v.EmprendedorId == run ||
                v.Mensaje.Any(m => m.EmisorId == run || m.ReceptorId == run))
            .ToListAsync();

        var resultado = new List<object>();

        foreach (var v in ventas)
        {
            bool soyCliente = v.ClienteId == run;
            bool soyEmprendedor = v.EmprendedorId == run;

            string contactoNombre;
            string contactoRol;

            if (soyCliente)
            {
                contactoRol = "emprendedor";
                contactoNombre = v.Emprendedor?.Empresa?.Razonsocial
                    ?? FormatearNombreUsuario(v.Emprendedor?.Usuario, $"Emprendedor (Pedido #{v.Idventa})");
            }
            else if (soyEmprendedor)
            {
                contactoRol = "cliente";
                contactoNombre = FormatearNombreUsuario(v.Cliente?.Usuario, $"Cliente (Pedido #{v.Idventa})");
            }
            else
            {
                var otro = v.Mensaje.FirstOrDefault(m => m.EmisorId != run)?.Emisor;
                contactoRol = "cliente";
                contactoNombre = FormatearNombreUsuario(otro, $"Pedido #{v.Idventa}");
            }

            var mensajesOrdenados = v.Mensaje
                .OrderBy(m => m.Fechaenvio)
                .ThenBy(m => m.Idmensaje)
                .Select(m => new
                {
                    id = $"msg-{m.Idmensaje}",
                    mensajeId = m.Idmensaje,
                    autor = m.EmisorId == run ? "yo" : "contacto",
                    texto = m.Contenido,
                    fecha = DateTime.SpecifyKind(m.Fechaenvio, DateTimeKind.Local).ToUniversalTime().ToString("O"),
                    leido = m.Leido
                })
                .ToList();

            var ultimoLeidoContacto = mensajesOrdenados
                .LastOrDefault(m => m.autor == "contacto" && m.leido);

            var ultimoMensaje = mensajesOrdenados.LastOrDefault();
            string? leidoHasta = ultimoMensaje?.autor == "yo"
                ? ultimoMensaje.id
                : ultimoLeidoContacto?.id;

            resultado.Add(new
            {
                id = $"venta-{v.Idventa}",
                ventaId = v.Idventa,
                contacto = new
                {
                    nombre = $"{contactoNombre} · Pedido #{v.Idventa}",
                    rol = contactoRol
                },
                leidoHasta,
                mensajes = mensajesOrdenados
            });
        }

        return Ok(resultado);
    }

    // POST: api/mensajeria/ventas/{ventaId}/mensajes
    [HttpPost("ventas/{ventaId:int}/mensajes")]
    public async Task<IActionResult> EnviarMensaje(int ventaId, [FromBody] EnviarMensajeDto dto)
    {
        var run = ObtenerRunUsuario();
        if (string.IsNullOrEmpty(run))
            return Unauthorized(new { mensaje = "Token inválido." });

        var texto = dto?.Texto?.Trim() ?? "";
        if (string.IsNullOrEmpty(texto))
            return BadRequest(new { mensaje = "Escribe un mensaje antes de enviarlo." });

        if (texto.Length > 500)
            return BadRequest(new { mensaje = "El mensaje puede tener hasta 500 caracteres." });

        var venta = await _context.Venta
            .FirstOrDefaultAsync(v => v.Idventa == ventaId);

        if (venta == null)
            return NotFound(new { mensaje = "La venta indicada no existe." });

        if (venta.ClienteId != run && venta.EmprendedorId != run)
            return Forbid();

        // El receptor es la contraparte en la venta
        string receptorId = (venta.ClienteId == run) ? venta.EmprendedorId : venta.ClienteId;

        var ahoraLocal = DateTime.Now;
        var nuevoMensaje = new Mensaje
        {
            Contenido = texto,
            Fechaenvio = DateTime.SpecifyKind(ahoraLocal, DateTimeKind.Unspecified),
            Leido = false,
            EmisorId = run,
            ReceptorId = receptorId,
            VentaId = ventaId
        };

        _context.Mensaje.Add(nuevoMensaje);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            id = $"msg-{nuevoMensaje.Idmensaje}",
            mensajeId = nuevoMensaje.Idmensaje,
            autor = "yo",
            texto = nuevoMensaje.Contenido,
            fecha = DateTime.SpecifyKind(nuevoMensaje.Fechaenvio, DateTimeKind.Local).ToUniversalTime().ToString("O"),
            leido = nuevoMensaje.Leido
        });
    }

    // PUT: api/mensajeria/ventas/{ventaId}/leer
    [HttpPut("ventas/{ventaId:int}/leer")]
    public async Task<IActionResult> MarcarLeida(int ventaId)
    {
        var run = ObtenerRunUsuario();
        if (string.IsNullOrEmpty(run))
            return Unauthorized(new { mensaje = "Token inválido." });

        var mensajesNoLeidos = await _context.Mensaje
            .Where(m => m.VentaId == ventaId && m.ReceptorId == run && !m.Leido)
            .ToListAsync();

        if (mensajesNoLeidos.Count > 0)
        {
            foreach (var msg in mensajesNoLeidos)
            {
                msg.Leido = true;
            }
            await _context.SaveChangesAsync();
        }

        return Ok(new { actualizados = mensajesNoLeidos.Count });
    }
}
