using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using LaguitoLibre.API.Common;
using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using LaguitoLibre.API.DTOs.Usuarios;
using LaguitoLibre.API.DTOs.Auth;
using Npgsql;
using LaguitoLibre.API.DTOs.Perfil;

namespace LaguitoLibre.API.Controllers;


[ApiController]
[Authorize(Roles = "Administrador")]
[Route("api/admin/usuarios")]
public class AdminUsuariosController : ApiControllerBase
{
    private readonly AppDbContext _context;

    public AdminUsuariosController(AppDbContext context)
    {
        _context = context;
    }

    // GET: api/admin/usuarios
    [HttpGet]
    public async Task<IActionResult> ListarUsuarios()
    {
        var usuarios = await _context.Usuario
            .AsNoTracking()
            .Where(u => u.Administrador == null &&
                (u.Cliente != null || u.Emprendedor != null))
            .OrderBy(u => u.Nombre1)
            .ThenBy(u => u.Apellido1)
            .Select(u => new UsuarioResponse
            {
                Run = u.Run,
                Nombre1 = u.Nombre1,
                Nombre2 = u.Nombre2,
                Apellido1 = u.Apellido1,
                Apellido2 = u.Apellido2,
                FechaNacimiento = u.Fechanac,
                FechaRegistro = u.Fecharegistro,
                EsCliente = u.Cliente != null,
                EsEmprendedor = u.Emprendedor != null,

                Correos = u.Correo
                    .OrderBy(c => c.Correo1)
                    .Select(c => c.Correo1)
                    .ToList(),

                Telefonos = u.Telefono
                    .OrderBy(t => t.Telefono1)
                    .Select(t => "+56" + t.Telefono1.ToString())
                    .ToList()
            })
            .ToListAsync();

        foreach (var usuario in usuarios)
        {
            if (usuario.EsCliente)
                usuario.Roles.Add("Cliente");

            if (usuario.EsEmprendedor)
                usuario.Roles.Add("Emprendedor");
        }

        return Success(
            usuarios,
            "Usuarios obtenidos correctamente."
        );
    }
    // GET: api/admin/usuarios/{id}
[HttpGet("{id}")]
public async Task<IActionResult> ObtenerUsuario(string id)
{
    string run = id.Trim().Replace(".", "").ToUpperInvariant();

    var usuario = await _context.Usuario
        .AsNoTracking()
        .Where(u => u.Run == run &&
            u.Administrador == null &&
            (u.Cliente != null || u.Emprendedor != null))
        .Select(u => new UsuarioResponse
        {
            Run = u.Run,
            Nombre1 = u.Nombre1,
            Nombre2 = u.Nombre2,
            Apellido1 = u.Apellido1,
            Apellido2 = u.Apellido2,
            FechaNacimiento = u.Fechanac,
            FechaRegistro = u.Fecharegistro,
            EsCliente = u.Cliente != null,
            EsEmprendedor = u.Emprendedor != null,

            Correos = u.Correo
                .OrderBy(c => c.Correo1)
                .Select(c => c.Correo1)
                .ToList(),

            Telefonos = u.Telefono
                .OrderBy(t => t.Telefono1)
                .Select(t => "+56" + t.Telefono1.ToString())
                .ToList()
        })
        .FirstOrDefaultAsync();

    if (usuario == null)
    {
        return NotFoundMsg("Usuario no encontrado.");
    }

    if (usuario.EsCliente)
        usuario.Roles.Add("Cliente");

    if (usuario.EsEmprendedor)
        usuario.Roles.Add("Emprendedor");

    return Success(
        usuario,
        "Usuario obtenido correctamente."
    );
}
// POST: api/admin/usuarios
[HttpPost]
public async Task<IActionResult> CrearUsuario(
    [FromBody] CrearUsuarioRequest request)
{
    // Preparar datos para reutilizar el validador
    var datosRegistro = new RegistroRequest
    {
        Run = request.Run,
        Nombre1 = request.Nombre1,
        Nombre2 = request.Nombre2,
        Apellido1 = request.Apellido1,
        Apellido2 = request.Apellido2,
        Correo = request.Correo,
        Telefono = request.Telefono,
        Fechanac = request.Fechanac,
        Clave = request.Clave,
        ConfirmarClave = request.ConfirmarClave,
        Rol = request.Rol
    };

    // Validar datos sin exigir términos y condiciones
    var errores = RegistroValidator.Validar(
        datosRegistro,
        exigirTerminos: false
    );

    if (request.Fechanac < new DateOnly(1940, 1, 1))
    {
        errores.Add("La fecha de nacimiento no puede ser anterior a 1940.");
    }

    if (errores.Count > 0)
    {
        return BadReq(
            "Los datos ingresados no son válidos.",
            errores.ToArray()
        );
    }

    // Normalizar datos
    string run = request.Run.Trim()
        .Replace(".", "")
        .ToUpperInvariant();

    string correo = request.Correo.Trim()
        .ToLowerInvariant();

    int telefono = int.Parse("9" + request.Telefono);

    // Verificar RUN duplicado
    if (await _context.Usuario.AnyAsync(u => u.Run == run))
    {
        return ConflictMsg("El RUN ya está registrado.");
    }

    // Verificar correo duplicado
    if (await _context.Correo.AnyAsync(
        c => c.Correo1.ToLower() == correo))
    {
        return ConflictMsg("El correo ya está registrado.");
    }

    // Verificar teléfono duplicado
    if (await _context.Telefono.AnyAsync(
        t => t.Telefono1 == telefono))
    {
        return ConflictMsg("El teléfono ya está registrado.");
    }

    // Generar hash seguro de la contraseña
    string claveHash = BCrypt.Net.BCrypt.HashPassword(
        request.Clave
    );

    // Crear usuario
    var usuario = new Usuario
    {
        Run = run,
        Nombre1 = request.Nombre1,
        Nombre2 = request.Nombre2,
        Apellido1 = request.Apellido1,
        Apellido2 = request.Apellido2,
        Fechanac = request.Fechanac,
        Fecharegistro = DateOnly.FromDateTime(DateTime.Today),
        Clave = claveHash
    };

    // Crear correo
    var nuevoCorreo = new Correo
    {
        Correo1 = correo,
        UsuarioId = run
    };

    // Crear teléfono
    var nuevoTelefono = new Telefono
    {
        Telefono1 = telefono,
        UsuarioId = run
    };

    // Agregar registros al contexto
    _context.Usuario.Add(usuario);
    _context.Correo.Add(nuevoCorreo);
    _context.Telefono.Add(nuevoTelefono);

    // Asignar rol
    if (request.Rol == "Cliente")
    {
        _context.Cliente.Add(new Cliente
        {
            UsuarioId = run
        });
    }
    else if (request.Rol == "Emprendedor")
    {
        _context.Emprendedor.Add(new Emprendedor
        {
            UsuarioId = run
        });
    }

    // Guardar registros en PostgreSQL
    try
    {
        await _context.SaveChangesAsync();
    }
    catch (DbUpdateException ex) when
        (ex.InnerException is PostgresException pg &&
         pg.SqlState == PostgresErrorCodes.UniqueViolation)
    {
        return ConflictMsg(
            "El RUN, correo o teléfono ya está registrado."
        );
    }
    catch (DbUpdateException)
    {
        return StatusCode(
            500,
            ApiResponse.Fail("No se pudo crear el usuario.")
        );
    }

    // Respuesta exitosa
    return CreatedOk(
        new UsuarioResponse
        {
            Run = usuario.Run,
            Nombre1 = usuario.Nombre1,
            Nombre2 = usuario.Nombre2,
            Apellido1 = usuario.Apellido1,
            Apellido2 = usuario.Apellido2,
            FechaNacimiento = usuario.Fechanac,
            FechaRegistro = usuario.Fecharegistro,
            EsCliente = request.Rol == "Cliente",
            EsEmprendedor = request.Rol == "Emprendedor",
            Roles = new List<string> { request.Rol },
            Correos = new List<string> { correo },
            Telefonos = new List<string> { "+56" + telefono }
        },
        "Usuario creado correctamente."
    );
}
// PUT: api/admin/usuarios/{id}
[HttpPut("{id}")]
public async Task<IActionResult> ActualizarUsuario(
    string id,
    [FromBody] ActualizarUsuarioRequest request)
{
    // Normalizar RUN
    string run = id.Trim()
        .Replace(".", "")
        .ToUpperInvariant();

    // Buscar usuario
    var usuario = await _context.Usuario
        .Include(u => u.Cliente)
        .Include(u => u.Emprendedor)
        .Include(u => u.Correo)
        .Include(u => u.Telefono)
        .FirstOrDefaultAsync(u => u.Run == run &&
            u.Administrador == null &&
            (u.Cliente != null || u.Emprendedor != null));

    if (usuario == null)
    {
        return NotFoundMsg("Usuario no encontrado.");
    }

    // Validar datos personales
    var errores = PerfilValidator.Validar(
        new ActualizarPerfilRequest
        {
            Nombre1 = request.Nombre1,
            Nombre2 = request.Nombre2,
            Apellido1 = request.Apellido1,
            Apellido2 = request.Apellido2,
            FechaNacimiento = request.FechaNacimiento
        }
    );

    // Validar fecha mínima
    if (request.FechaNacimiento < new DateOnly(1940, 1, 1))
    {
        errores.Add(
            "La fecha de nacimiento no puede ser anterior a 1940."
        );
    }

    // Validar correos
    errores.AddRange(
        PerfilValidator.ValidarCorreos(
            new ActualizarCorreosRequest
            {
                Correos = request.Correos
            }
        )
    );

    // Validar teléfonos
    errores.AddRange(
        PerfilValidator.ValidarTelefonos(
            new ActualizarTelefonosRequest
            {
                Telefonos = request.Telefonos
            }
        )
    );

    if (errores.Count > 0)
    {
        return BadReq(
            "Los datos ingresados no son válidos.",
            errores.ToArray()
        );
    }

    // Normalizar correos
    var correos = request.Correos
        .Select(c => PerfilValidator.NormalizarCorreo(c))
        .ToList();

    // Normalizar teléfonos
    var telefonos = request.Telefonos
        .Select(t => PerfilValidator.NormalizarTelefono(t))
        .Select(t => int.Parse(t.Substring(3)))
        .ToList();

    // Verificar correos pertenecientes a otros usuarios
    if (await _context.Correo.AnyAsync(c =>
        c.UsuarioId != run &&
        correos.Contains(c.Correo1.ToLower())))
    {
        return ConflictMsg(
            "Uno de los correos ya pertenece a otro usuario."
        );
    }

    // Verificar teléfonos pertenecientes a otros usuarios
    if (await _context.Telefono.AnyAsync(t =>
        t.UsuarioId != run &&
        telefonos.Contains(t.Telefono1)))
    {
        return ConflictMsg(
            "Uno de los teléfonos ya pertenece a otro usuario."
        );
    }

    // Actualizar datos personales
    usuario.Nombre1 = request.Nombre1;
    usuario.Nombre2 = request.Nombre2;
    usuario.Apellido1 = request.Apellido1;
    usuario.Apellido2 = request.Apellido2;
    usuario.Fechanac = request.FechaNacimiento;

    // Obtener correos actuales
    var correosActuales = usuario.Correo
        .Select(c => c.Correo1)
        .ToList();

    // Eliminar correos que ya no se necesitan
    var correosEliminar = usuario.Correo
        .Where(c => !correos.Contains(c.Correo1))
        .ToList();

    _context.Correo.RemoveRange(correosEliminar);

    // Agregar únicamente correos nuevos
    foreach (var correo in correos)
    {
        if (!correosActuales.Contains(correo))
        {
            _context.Correo.Add(new Correo
            {
                Correo1 = correo,
                UsuarioId = run
            });
        }
    }

    // Obtener teléfonos actuales
    var telefonosActuales = usuario.Telefono
        .Select(t => t.Telefono1)
        .ToList();

    // Eliminar teléfonos que ya no se necesitan
    var telefonosEliminar = usuario.Telefono
        .Where(t => !telefonos.Contains(t.Telefono1))
        .ToList();

    _context.Telefono.RemoveRange(telefonosEliminar);

    // Agregar únicamente teléfonos nuevos
    foreach (var telefono in telefonos)
    {
        if (!telefonosActuales.Contains(telefono))
        {
            _context.Telefono.Add(new Telefono
            {
                Telefono1 = telefono,
                UsuarioId = run
            });
        }
    }

    // Guardar cambios
    try
    {
        await _context.SaveChangesAsync();
    }
    catch (DbUpdateException ex) when
        (ex.InnerException is PostgresException pg &&
         pg.SqlState == PostgresErrorCodes.UniqueViolation)
    {
        return ConflictMsg(
            "Uno de los correos o teléfonos ya está registrado."
        );
    }
    catch (DbUpdateException)
    {
        return StatusCode(
            500,
            ApiResponse.Fail("No se pudo actualizar el usuario.")
        );
    }

    // Preparar roles
    var roles = new List<string>();

    if (usuario.Cliente != null)
        roles.Add("Cliente");

    if (usuario.Emprendedor != null)
        roles.Add("Emprendedor");

    // Respuesta exitosa
    return Success(
        new UsuarioResponse
        {
            Run = usuario.Run,
            Nombre1 = usuario.Nombre1,
            Nombre2 = usuario.Nombre2,
            Apellido1 = usuario.Apellido1,
            Apellido2 = usuario.Apellido2,
            FechaNacimiento = usuario.Fechanac,
            FechaRegistro = usuario.Fecharegistro,
            EsCliente = usuario.Cliente != null,
            EsEmprendedor = usuario.Emprendedor != null,
            Roles = roles,
            Correos = correos,
            Telefonos = telefonos
                .Select(t => "+56" + t)
                .ToList()
        },
        "Usuario actualizado correctamente."
    );
}
// DELETE: api/admin/usuarios/{id}
[HttpDelete("{id}")]
public async Task<IActionResult> EliminarUsuario(string id)
{
    // Normalizar RUN
    string run = id.Trim()
        .Replace(".", "")
        .ToUpperInvariant();

    // Iniciar transacción
    await using var transaccion =
        await _context.Database.BeginTransactionAsync();

    try
    {
        // Bloquear registros durante la eliminación
        await _context.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT run FROM usuario WHERE run = {run} FOR UPDATE");

        await _context.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT usuario_id FROM cliente WHERE usuario_id = {run} FOR UPDATE");

        await _context.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT usuario_id FROM emprendedor WHERE usuario_id = {run} FOR UPDATE");

        // Buscar usuario y proteger administradores
        var usuario = await _context.Usuario
            .AsNoTracking()
            .FirstOrDefaultAsync(u =>
                u.Run == run &&
                u.Administrador == null &&
                (u.Cliente != null || u.Emprendedor != null));

        if (usuario == null)
        {
            return NotFoundMsg("Usuario no encontrado.");
        }

        // Verificar dependencias protegidas
        bool tieneDependencias = await _context.Database
            .SqlQuery<bool>($"""
                SELECT (
                    EXISTS (
                        SELECT 1 FROM venta
                        WHERE cliente_id = {run}
                        OR emprendedor_id = {run}
                    )
                    OR EXISTS (
                        SELECT 1 FROM producto
                        WHERE emprendedor_id = {run}
                    )
                    OR EXISTS (
                        SELECT 1 FROM servicio
                        WHERE emprendedor_id = {run}
                    )
                    OR EXISTS (
                        SELECT 1 FROM cotizacion
                        WHERE cliente_id = {run}
                        OR emprendedor_id = {run}
                    )
                    OR EXISTS (
                        SELECT 1 FROM mensaje
                        WHERE emisor_id = {run}
                        OR receptor_id = {run}
                    )
                    OR EXISTS (
                        SELECT 1 FROM contesta
                        WHERE usuario_id = {run}
                    )
                    OR EXISTS (
                        SELECT 1 FROM averigua
                        WHERE usuario_id = {run}
                    )
                    OR EXISTS (
                        SELECT 1 FROM consulta
                        WHERE usuario_id = {run}
                    )
                ) AS "Value"
                """)
            .SingleAsync();

        if (tieneDependencias)
        {
            return ConflictMsg(
                "No se puede eliminar el usuario porque tiene registros comerciales o interacciones asociadas."
            );
        }

        // Eliminar usuario
        // PostgreSQL aplica las eliminaciones en cascada
        int eliminados = await _context.Usuario
            .Where(u => u.Run == run &&
                u.Administrador == null &&
                (u.Cliente != null || u.Emprendedor != null))
            .ExecuteDeleteAsync();

        if (eliminados == 0)
        {
            return NotFoundMsg("Usuario no encontrado.");
        }

        // Confirmar eliminación
        await transaccion.CommitAsync();

        return Success(
            new { run },
            "Usuario eliminado correctamente."
        );
    }
    catch (PostgresException pg) when (
        pg.SqlState == PostgresErrorCodes.ForeignKeyViolation ||
        pg.SqlState == PostgresErrorCodes.RaiseException)
    {
        await transaccion.RollbackAsync();

        return ConflictMsg(
            "No se puede eliminar el usuario debido a restricciones de la base de datos."
        );
    }
    catch (Exception)
    {
        await transaccion.RollbackAsync();

        return StatusCode(
            500,
            ApiResponse.Fail("No se pudo eliminar el usuario.")
        );
    }
}
}