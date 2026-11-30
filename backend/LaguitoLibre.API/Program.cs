using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Features.Catalogo;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using LaguitoLibre.API.Features.Comunidad;
var builder = WebApplication.CreateBuilder(args);

<<<<<<< HEAD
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
=======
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
>>>>>>> 47eb94c5de9614d2e5e2ac40d355caa4752b1c23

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
<<<<<<< HEAD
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

=======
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
        };
    });

builder.Services.AddAuthorization();

var origins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ?? [];

builder.Services.AddCors(options =>
    options.AddPolicy("Front", policy =>
        policy.WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddProblemDetails();
builder.Services.Configure<RouteHandlerOptions>(
    options => options.ThrowOnBadRequest = false);
>>>>>>> 47eb94c5de9614d2e5e2ac40d355caa4752b1c23
builder.Services.AddOpenApi();

// Primero se crea app.
var app = builder.Build();

// Después se utiliza.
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
app.UseAuthentication();
app.UseAuthorization();

<<<<<<< HEAD
=======
app.MapControllers();
app.MapProductosPublicos();
app.MapServiciosPublicos();
app.MapComunidadPublica();


>>>>>>> 47eb94c5de9614d2e5e2ac40d355caa4752b1c23
app.Run();