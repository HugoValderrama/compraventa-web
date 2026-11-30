using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs;
using LaguitoLibre.API.Models;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Controllers;

// Inventario del emprendedor: una fila por variante de sus productos (varianteproducto), con el
// stock sumado de todas sus bodegas (tabla contiene).
// Los productos de datos antiguos que tienen stock sin variante aparecen como filas aparte, con
// id negativo (-idcontiene); de esas filas solo se puede cambiar el stock.
[Route("api")]
public class InventarioController : EmprendedorControllerBase
{
    private const int MaxStock = 99999;

    public InventarioController(AppDbContext db) : base(db)
    {
    }

    // GET /api/me/inventory
    [HttpGet("me/inventory")]
    public async Task<IActionResult> MiInventario()
    {
        var (run, error) = await ExigirEmprendedor();
        if (error != null) return error;

        return Ok(await CargarItems(run, null));
    }

    // PATCH /api/variants/{id}/stock      cuerpo: { "stock": 12 }
    // {id} es el varianteId que entrega GET /api/me/inventory (idvariante, o negativo para stock sin variante).
    [HttpPatch("variants/{id:int}/stock")]
    public async Task<IActionResult> ActualizarStock(int id, [FromBody] StockEntrada datos)
    {
        var (run, error) = await ExigirEmprendedor();
        if (error != null) return error;

        if (datos.Stock == null || datos.Stock < 0 || datos.Stock > MaxStock)
            return Invalido(new Dictionary<string, string[]>
            {
                ["stock"] = new[] { $"El stock debe ser un entero entre 0 y {MaxStock}." },
            });

        var stock = datos.Stock.Value;

        if (id > 0)
        {
            var variante = await Db.Set<Varianteproducto>()
                .Include(v => v.Producto)
                .Include(v => v.Contiene)
                .FirstOrDefaultAsync(v => v.Idvariante == id);

            if (variante == null) return Problem(detail: "La variante ya no existe.", statusCode: 404);
            if (variante.Producto.EmprendedorId != run)
                return Problem(detail: "No puedes modificar el stock de un producto ajeno.", statusCode: 403);

            var filas = variante.Contiene.ToList();
            var bodegaId = filas.Count == 0 ? (await VariantesProducto.ObtenerBodega(Db, run)).Idinventario : 0;
            var nueva = VariantesProducto.FijarStock(filas, stock, bodegaId, variante.ProductoId, variante.Idvariante);
            if (nueva != null) Db.Contiene.Add(nueva);
            await Db.SaveChangesAsync();
        }
        else if (id < 0)
        {
            var fila = await Db.Contiene
                .Include(c => c.Producto)
                .FirstOrDefaultAsync(c => c.Idcontiene == -id && c.VarianteId == null);

            if (fila == null) return Problem(detail: "La variante ya no existe.", statusCode: 404);
            if (fila.Producto.EmprendedorId != run)
                return Problem(detail: "No puedes modificar el stock de un producto ajeno.", statusCode: 403);

            fila.Stock = stock;
            await Db.SaveChangesAsync();
        }
        else
        {
            return Problem(detail: "La variante ya no existe.", statusCode: 404);
        }

        var item = (await CargarItems(run, id)).FirstOrDefault();
        return item == null ? Problem(detail: "La variante ya no existe.", statusCode: 404) : Ok(item);
    }

    // ---------------------------------------------------------------------

    // soloId = null devuelve todo el inventario; con un id, solo esa fila.
    private async Task<List<InventarioItem>> CargarItems(string run, int? soloId)
    {
        var todas = soloId == null;
        var idVariante = soloId ?? 0;                      // > 0 solo si pide una variante
        var idContiene = soloId < 0 ? -soloId.Value : 0;   // > 0 solo si pide stock sin variante

        var variantes = await Db.Set<Varianteproducto>()
            .AsNoTracking()
            .Where(v => v.Producto.EmprendedorId == run && (todas || v.Idvariante == idVariante))
            .Select(v => new
            {
                v.Idvariante,
                v.ProductoId,
                ProductoNombre = v.Producto.Nombre,
                v.Producto.Caracteristicas,
                v.Producto.Activo,
                Categoria = v.Producto.Categoria.Select(x => x.Nombre).FirstOrDefault(),
                v.Talla,
                v.Color,
                v.Material,
                v.Sku,
                Stock = v.Contiene.Sum(c => (int?)c.Stock) ?? 0,
            })
            .ToListAsync();

        var sinVariante = await Db.Contiene
            .AsNoTracking()
            .Where(c => c.VarianteId == null && c.Producto.EmprendedorId == run && (todas || c.Idcontiene == idContiene))
            .Select(c => new
            {
                c.Idcontiene,
                c.ProductoId,
                ProductoNombre = c.Producto.Nombre,
                c.Producto.Caracteristicas,
                c.Producto.Activo,
                Categoria = c.Producto.Categoria.Select(x => x.Nombre).FirstOrDefault(),
                Etiqueta = c.Inventario.Nombre,
                c.Stock,
            })
            .ToListAsync();

        var items = new List<InventarioItem>();

        foreach (var f in variantes)
        {
            var extra = BienJson.Leer<ProductoExtra>(f.Caracteristicas);
            items.Add(new InventarioItem
            {
                VarianteId = f.Idvariante,
                ProductoId = f.ProductoId,
                ProductoNombre = f.ProductoNombre,
                Foto = extra.Fotos.FirstOrDefault(),
                Categoria = f.Categoria ?? "",
                Etiqueta = VariantesProducto.EtiquetaDe(f.Talla, f.Color, f.Material),
                TipoVariante = extra.TipoVariante,
                Sku = f.Sku,
                Stock = f.Stock,
                Activo = f.Activo,
            });
        }

        foreach (var f in sinVariante)
        {
            var extra = BienJson.Leer<ProductoExtra>(f.Caracteristicas);
            items.Add(new InventarioItem
            {
                VarianteId = -f.Idcontiene,
                ProductoId = f.ProductoId,
                ProductoNombre = f.ProductoNombre,
                Foto = extra.Fotos.FirstOrDefault(),
                Categoria = f.Categoria ?? "",
                Etiqueta = f.Etiqueta,
                TipoVariante = extra.TipoVariante,
                Sku = "",
                Stock = f.Stock,
                Activo = f.Activo,
            });
        }

        return items
            .OrderBy(i => i.ProductoNombre)
            .ThenBy(i => i.ProductoId)
            .ThenBy(i => i.VarianteId < 0 ? 1 : 0)
            .ThenBy(i => Math.Abs(i.VarianteId))
            .ToList();
    }
}
