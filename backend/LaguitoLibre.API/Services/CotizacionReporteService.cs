using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs.Reportes;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

/// <summary>Datos para el PDF de una cotización. Solo lectura: nunca modifica la BD.</summary>
public class CotizacionReporteService
{
    private readonly AppDbContext _context;
    public CotizacionReporteService(AppDbContext context) => _context = context;

    public async Task<ServiceResult<CotizacionPdfDto>> ObtenerAsync(int id, string run, bool esAdmin)
    {
        var c = await _context.Cotizacion.AsNoTracking()
            .Where(x => x.Idcotizacion == id)
            .Select(x => new
            {
                x.Idcotizacion,
                x.ClienteId,
                x.EmprendedorId,
                x.Fecha,
                x.Validez,
                x.Estado,
                x.VentaId,
                x.Precio,
                x.FechaUltimoAjuste,
                Productos = x.Cotiza
                    .Select(z => new { z.Producto.Nombre, z.Cantidad, z.Preciounitario })
                    .ToList(),
                Servicios = x.Presupuesta
                    .Select(z => new { z.Servicio.Nombre, z.Cantidad, z.Preciounitario })
                    .ToList()
            })
            .FirstOrDefaultAsync();

        // Ajena = 404 (no se revela que existe), igual que en pedidos y boletas.
        if (c == null || !(esAdmin || c.ClienteId == run || c.EmprendedorId == run))
            return ServiceResult<CotizacionPdfDto>.NotFound("Cotización no encontrada.");

        var runs = new[] { c.ClienteId, c.EmprendedorId };
        var nombres = await _context.Usuario.AsNoTracking()
            .Where(u => runs.Contains(u.Run))
            .ToDictionaryAsync(u => u.Run, u => u.Nombre1 + " " + u.Apellido1);

        var hoy = DateOnly.FromDateTime(DateTime.Now);
        // Expirada: venció la validez y no se convirtió en venta. Solo se calcula, no se guarda.
        var expirada = c.Validez < hoy && c.VentaId == null;

        var lineas = c.Productos
            .Select(p => new CotizacionLineaPdfDto("Producto", p.Nombre, p.Cantidad, p.Preciounitario, p.Cantidad * p.Preciounitario))
            .Concat(c.Servicios
                .Select(s => new CotizacionLineaPdfDto("Servicio", s.Nombre, s.Cantidad, s.Preciounitario, s.Cantidad * s.Preciounitario)))
            .ToList();

        var dto = new CotizacionPdfDto
        {
            IdCotizacion = c.Idcotizacion,
            Fecha = c.Fecha,
            Validez = c.Validez,
            FechaUltimoAjuste = c.FechaUltimoAjuste,
            Expirada = expirada,
            EstadoMostrado = expirada ? "Expirada" : c.Estado,
            ClienteId = c.ClienteId,
            ClienteNombre = nombres.GetValueOrDefault(c.ClienteId, c.ClienteId),
            EmprendedorId = c.EmprendedorId,
            EmprendedorNombre = nombres.GetValueOrDefault(c.EmprendedorId, c.EmprendedorId),
            Lineas = lineas,
            Total = c.Precio
        };

        return ServiceResult<CotizacionPdfDto>.Ok(dto);
    }
}
