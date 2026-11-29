using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using LaguitoLibre.API.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// CORS: orígenes desde la configuración (Cors:AllowedOrigins) o, si no hay, el frontend local de Vite.
var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
if (origins is null || origins.Length == 0)
    origins = ["http://localhost:5173", "http://127.0.0.1:5173"];

builder.Services.AddCors(o => o.AddPolicy("Frontend", p =>
    p.WithOrigins(origins)
     .AllowAnyHeader()
     .AllowAnyMethod()));

builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddControllers().AddJsonOptions(o =>
    o.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles);

var jwt = builder.Configuration.GetSection("Jwt");
var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
.AddJwtBearer(o =>
{
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = jwt["Issuer"],
        ValidateAudience = true,
        ValidAudience = jwt["Audience"],
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = signingKey,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromMinutes(1),
        RoleClaimType = ClaimTypes.Role,
        NameClaimType = ClaimTypes.NameIdentifier
    };
});
builder.Services.AddAuthorization();

builder.Services.AddOpenApi();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}
else
{
    // En desarrollo se usa http://localhost:7173; una redirección a https rompería las llamadas del navegador.
    app.UseHttpsRedirection();
}

app.UseCors("Frontend");   // antes de autenticación y autorización
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();