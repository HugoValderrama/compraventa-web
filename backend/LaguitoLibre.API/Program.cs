using System.Security.Claims;
using System.Text;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

// QuestPDF: la licencia se declara una sola vez, antes de generar cualquier PDF.
QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);

// ---------- Base de datos ----------
// OJO: el nombre debe coincidir con appsettings.json y con el comando de scaffold
// (Name=ConnectionStrings:Default). Se usa "Default" para ser consistente.
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

// ---------- Servicios de negocio ----------
builder.Services.AddScoped<PedidoDetalleService>();
builder.Services.AddScoped<DespachoService>();
builder.Services.AddScoped<PedidoListadoService>();
builder.Services.AddScoped<PdfService>();
builder.Services.AddScoped<CheckoutService>();
builder.Services.AddScoped<CompraClienteService>();
builder.Services.AddScoped<PedidoService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<AdminVentaService>();
builder.Services.AddScoped<ReporteService>();
builder.Services.AddScoped<CategoriaService>();
builder.Services.AddScoped<AdminDashboardService>();
builder.Services.AddScoped<CotizacionReporteService>();

// Con DTOs ya no se serializan entidades, asi que no hace falta IgnoreCycles.
builder.Services.AddControllers();

// ---------- JWT ----------
var jwt = builder.Configuration.GetSection("Jwt");
var jwtKey = jwt["Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
    throw new InvalidOperationException("Jwt:Key debe existir en appsettings y tener al menos 32 caracteres.");

var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));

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

// ---------- CORS ----------
// Origenes permitidos en appsettings: "Cors": { "AllowedOrigins": [ "http://localhost:5173", "http://192.168.1.50:5173" ] }
var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddPolicy("Front", p =>
    p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddOpenApi();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// En la Raspberry Pi se usa HTTP dentro de la LAN: la redireccion a HTTPS rompe
// los preflight de CORS si no hay certificado. Solo se activa fuera de Development
// cuando se configura un puerto HTTPS explicito.
if (!string.IsNullOrEmpty(builder.Configuration["ASPNETCORE_HTTPS_PORT"]))
{
    app.UseHttpsRedirection();
}

app.UseCors("Front");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
