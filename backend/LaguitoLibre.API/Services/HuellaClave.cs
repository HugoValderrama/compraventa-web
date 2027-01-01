using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace LaguitoLibre.API.Services;

// El token guarda una huella del hash de la clave: si la clave cambia, deja de valer.
public static class HuellaClave
{
    public const string Claim = "huella";

    public static string De(string claveHash) =>
        Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(claveHash)));

    public static async Task ValidarAsync(TokenValidatedContext ctx)
    {
        var run = ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
        var huella = ctx.Principal?.FindFirstValue(Claim);
        var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
        var clave = await db.Usuario.AsNoTracking().Where(u => u.Run == run)
            .Select(u => u.Clave).FirstOrDefaultAsync();
        if (clave == null || huella != De(clave))
            ctx.Fail("La sesión ya no es válida.");
    }
}
