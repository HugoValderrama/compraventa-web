using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.RegularExpressions;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Auth;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace LaguitoLibre.API.Services;

public class AuthService
{
    private readonly AppDbContext _context;
    private readonly IConfiguration _config;

    public AuthService(AppDbContext context, IConfiguration config)
    {
        _context = context;
        _config = config;
    }

    // El RUN se guarda siempre sin espacios y con la K en mayuscula (12345678-K)
    private static string NormalizarRun(string run) => run.Trim().ToUpperInvariant();

    // ---------------------------------------------------------------
    // POST api/auth/register
    // ---------------------------------------------------------------
    public async Task<ServiceResult<RegisterResponseDto>> RegistrarAsync(RegisterRequestDto request)
    {
        var run = NormalizarRun(request.Run);
        var tipo = request.Tipo.Trim().ToLowerInvariant();

        var hoy = DateOnly.FromDateTime(DateTime.Now);
        if (request.Fechanac < new DateOnly(1940, 1, 1) || request.Fechanac >= hoy)
            return ServiceResult<RegisterResponseDto>.BadRequest("Fecha de nacimiento fuera de rango.");

        var edad = hoy.Year - request.Fechanac.Year;
        if (request.Fechanac > hoy.AddYears(-edad)) edad--;
        if (edad < 18)
            return ServiceResult<RegisterResponseDto>.BadRequest("Debes ser mayor de edad para registrarte.");

        if (await _context.Usuario.AnyAsync(u => u.Run == run))
            return ServiceResult<RegisterResponseDto>.BadRequest("El RUN ya se encuentra registrado.");

        _context.Usuario.Add(new Usuario
        {
            Run = run,
            Nombre1 = request.Nombre1.Trim(),
            Nombre2 = string.IsNullOrWhiteSpace(request.Nombre2) ? null : request.Nombre2.Trim(),
            Apellido1 = request.Apellido1.Trim(),
            Apellido2 = string.IsNullOrWhiteSpace(request.Apellido2) ? null : request.Apellido2.Trim(),
            Clave = BCrypt.Net.BCrypt.HashPassword(request.Clave),
            Fechanac = request.Fechanac
            // Fecharegistro: lo asigna la BD (DEFAULT CURRENT_DATE)
        });

        // Todo usuario es cliente (req. 6: los emprendedores tambien pueden comprar)
        _context.Cliente.Add(new Cliente { UsuarioId = run, Descuento = 0 });
        if (tipo == "emprendedor")
            _context.Emprendedor.Add(new Emprendedor { UsuarioId = run });

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" })
        {
            // Dos registros simultaneos con el mismo RUN: gana el primero
            return ServiceResult<RegisterResponseDto>.BadRequest("El RUN ya se encuentra registrado.");
        }
        catch (DbUpdateException ex)
        {
            return ServiceResult<RegisterResponseDto>.Conflict("No se pudo registrar el usuario.", ex.InnerException?.Message);
        }

        return ServiceResult<RegisterResponseDto>.Created(new RegisterResponseDto
        {
            Mensaje = "Usuario registrado exitosamente",
            Run = run
        });
    }

    // ---------------------------------------------------------------
    // POST api/auth/login
    // ---------------------------------------------------------------
    public async Task<ServiceResult<LoginResponseDto>> LoginAsync(LoginRequestDto request)
    {
        var run = NormalizarRun(request.Run);

        var usuario = await _context.Usuario.AsNoTracking()
            .Include(u => u.Administrador)
            .Include(u => u.Emprendedor)
            .Include(u => u.Cliente)
            .FirstOrDefaultAsync(u => u.Run == run);

        if (usuario == null || !BCrypt.Net.BCrypt.Verify(request.Clave, usuario.Clave))
            return ServiceResult<LoginResponseDto>.Unauthorized("RUN o contraseña incorrectos.");

        var roles = new List<string>();
        if (usuario.Administrador != null) roles.Add("administrador");
        if (usuario.Emprendedor != null) roles.Add("emprendedor");
        if (usuario.Cliente != null) roles.Add("cliente");

        return ServiceResult<LoginResponseDto>.Ok(new LoginResponseDto
        {
            Token = GenerarJwt(usuario, roles),
            Usuario = new UsuarioSesionDto
            {
                Id = usuario.Run,
                Nombre = $"{usuario.Nombre1} {usuario.Apellido1}",
                Roles = roles
            }
        });
    }

    private string GenerarJwt(Usuario usuario, List<string> roles)
    {
        var jwt = _config.GetSection("Jwt");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, usuario.Run),
            new(ClaimTypes.Name, $"{usuario.Nombre1} {usuario.Apellido1}")
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));

        var token = new JwtSecurityToken(
            issuer: jwt["Issuer"],
            audience: jwt["Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddHours(4),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
