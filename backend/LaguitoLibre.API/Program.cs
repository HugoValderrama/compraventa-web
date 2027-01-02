using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Features.Catalogo;
using LaguitoLibre.API.Features.Comunidad;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;

using LaguitoLibre.API.Features;
using LaguitoLibre.API.Services;
QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);

// ---------- Base de datos (PostgreSQL) ----------
var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection");

if (string.IsNullOrWhiteSpace(connectionString))
    throw new InvalidOperationException(
        "Falta configurar ConnectionStrings:DefaultConnection.");

builder.Services.AddDbContext<AppDbContext>(
    options => options.UseNpgsql(connectionString));

builder.Services.AddControllers().AddJsonOptions(options =>
    options.JsonSerializerOptions.ReferenceHandler =
        ReferenceHandler.IgnoreCycles);

// ---------- JWT ----------
var jwt = builder.Configuration.GetSection("Jwt");
var jwtKey = jwt["Key"];

if (string.IsNullOrWhiteSpace(jwtKey))
    throw new InvalidOperationException("Falta configurar Jwt:Key.");

var signingKey =
    new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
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
        }; options.Events = new JwtBearerEvents { OnTokenValidated = LaguitoLibre.API.Services.HuellaClave.ValidarAsync };
    });

builder.Services.AddAuthorization();

// ---------- CORS ----------
// Orígenes desde Cors:AllowedOrigins; si no hay, el frontend local de Vite.
var origins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>();

if (origins is null || origins.Length == 0)
    origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8081",
        "http://127.0.0.1:8081"
    ];

// El nombre de la política debe coincidir con app.UseCors("Frontend") más abajo.
builder.Services.AddCors(options =>
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddProblemDetails();
builder.Services.Configure<RouteHandlerOptions>(
    options => options.ThrowOnBadRequest = false);
builder.Services.AddOpenApi();

// ---------- Servicios de la aplicación ----------
builder.Services.AddScoped<AdminDashboardService>();
builder.Services.AddScoped<AdminVentaService>();
builder.Services.AddScoped<CategoriaService>();
builder.Services.AddScoped<CheckoutService>();
builder.Services.AddScoped<CompraClienteService>();
builder.Services.AddScoped<CotizacionReporteService>();
builder.Services.AddScoped<DespachoService>();
builder.Services.AddScoped<PdfService>();
builder.Services.AddScoped<PedidoDetalleService>();
builder.Services.AddScoped<PedidoListadoService>();
builder.Services.AddScoped<PedidoService>();
builder.Services.AddScoped<ReporteService>();
builder.Services.AddHostedService<CotizacionesVencimientoService>();

// ---------- Límite de intentos de login ----------
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.OnRejected = async (ctx, token) =>
        await ctx.HttpContext.Response.WriteAsJsonAsync(
            new { message = "Demasiados intentos. Espera un minuto." }, token);
    options.AddPolicy("login", http =>
        System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
            http.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
            _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1)
            }));
});

// Primero se crea app.
var app = builder.Build();

// Después se utiliza.
// IP y https reales detrás de un proxy (por defecto solo confía en la misma máquina)
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor
        | Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto
});
app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}
else
{
    // En desarrollo se usa http://localhost:7173; una redirección a https rompería las llamadas del navegador.
    app.UseHttpsRedirection();
}

// Fotos subidas por los emprendedores (UploadsController): se sirven en /uploads/...
// La carpeta queda fuera de wwwroot y está ignorada por git.
var carpetaUploads = Path.Combine(app.Environment.ContentRootPath, "uploads");
Directory.CreateDirectory(carpetaUploads);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(carpetaUploads),
    RequestPath = "/uploads",
});

app.UseCors("Frontend");   // antes de autenticación y autorización
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapProductosPublicos();
app.MapServiciosPublicos();
app.MapComunidadPublica();

app.Run();