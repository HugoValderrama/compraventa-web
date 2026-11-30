using System.Security.Claims;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Controllers;

[Route("api/metodos-pago")]
[ApiController]
[Authorize]
public class MetodosPagoController : ControllerBase
{
    private readonly AppDbContext _context;

    public MetodosPagoController(AppDbContext context)
    {
        _context = context;
    }

    private string? ObtenerRunUsuario()
    {
        return User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? User.FindFirstValue("run")
            ?? User.FindFirstValue("Run");
    }

    public class RegistrarMetodoPagoDto
    {
        public string Tipo { get; set; } = null!; // "tarjeta" o "transferencia"
        public string? Bin { get; set; }
        public string? UltimosDigitos { get; set; }
        public string? CodTransferencia { get; set; }
    }

    // POST: api/metodos-pago/obtener-o-crear
    [HttpPost("obtener-o-crear")]
    public async Task<IActionResult> ObtenerOCrear([FromBody] RegistrarMetodoPagoDto dto)
    {
        var run = ObtenerRunUsuario();
        if (string.IsNullOrEmpty(run))
            return Unauthorized(new { mensaje = "Token inválido." });

        var clienteExiste = await _context.Cliente.AnyAsync(c => c.UsuarioId == run);
        if (!clienteExiste)
            return BadRequest(new { mensaje = "El usuario actual no tiene perfil de cliente." });

        if (dto.Tipo == "tarjeta")
        {
            if (string.IsNullOrWhiteSpace(dto.Bin) || dto.Bin.Length < 6 || string.IsNullOrWhiteSpace(dto.UltimosDigitos))
                return BadRequest(new { mensaje = "Datos de tarjeta incompletos." });

            var bin6 = dto.Bin.Substring(0, 6);
            var ultimos4 = dto.UltimosDigitos.Length > 4
                ? dto.UltimosDigitos.Substring(dto.UltimosDigitos.Length - 4)
                : dto.UltimosDigitos;

            // Verificar que el BIN exista en la tabla tarjeta (clave foránea)
            var tarjetaExiste = await _context.Tarjeta.AnyAsync(t => t.Bin == bin6);
            if (!tarjetaExiste)
                return BadRequest(new { mensaje = "El BIN de la tarjeta no está registrado en el sistema." });

            // 1. Buscar si este cliente ya usó esta misma tarjeta (mismo BIN y mismos 4 últimos dígitos)
            var existente = await _context.Metodopago
                .FirstOrDefaultAsync(m =>
                    m.ClienteId == run &&
                    m.BinId == bin6 &&
                    m.Ultimosdigitos == ultimos4);

            if (existente != null)
            {
                return Ok(new
                {
                    idmetodopago = existente.Idmetodopago,
                    reutilizado = true
                });
            }

            // 2. Si no existe, calcular siguiente ID (Max + 1) y guardar
            var maxId = await _context.Metodopago.MaxAsync(m => (int?)m.Idmetodopago) ?? 0;

            var nuevoMetodo = new Metodopago
            {
                Idmetodopago = maxId + 1,
                ClienteId = run,
                BinId = bin6,
                Ultimosdigitos = ultimos4,
                Codtransferencia = null
            };

            _context.Metodopago.Add(nuevoMetodo);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                idmetodopago = nuevoMetodo.Idmetodopago,
                reutilizado = false
            });
        }
        else if (dto.Tipo == "transferencia")
        {
            var maxId = await _context.Metodopago.MaxAsync(m => (int?)m.Idmetodopago) ?? 0;
            var codigo = string.IsNullOrWhiteSpace(dto.CodTransferencia)
                ? $"TRF-{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}"
                : dto.CodTransferencia;

            var nuevoMetodo = new Metodopago
            {
                Idmetodopago = maxId + 1,
                ClienteId = run,
                BinId = null,
                Ultimosdigitos = null,
                Codtransferencia = codigo
            };

            _context.Metodopago.Add(nuevoMetodo);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                idmetodopago = nuevoMetodo.Idmetodopago,
                reutilizado = false
            });
        }

        return BadRequest(new { mensaje = "Método de pago no soportado." });
    }
}
