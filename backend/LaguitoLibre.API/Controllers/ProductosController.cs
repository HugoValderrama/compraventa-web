using LaguitoLibre.API.Data;
using LaguitoLibre.API.DTOs;
using LaguitoLibre.API.Models;
using LaguitoLibre.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace LaguitoLibre.API.Controllers;

// "Mis productos" con variantes.
//   variante = fila de varianteproducto (sku, talla/color/material) + stock en contiene, dentro de
//              la bodega del emprendedor (ver Services/VariantesProducto.cs)
//   precio -> columna producto.precio; edad -> producto.edadminima (0 = sin restricción)
//   fotos, envío y tipo de variante -> columna producto.caracteristicas (jsonb)
[Route("api")]
public class ProductosController : EmprendedorControllerBase
{
    private const int MaxNombre = 50;         // producto.nombre varchar(50)
    private const int MaxDescripcion = 100;   // límite del formulario (la columna admite 500)
    private const int MaxTipoVariante = 20;
    private const int MaxEtiqueta = 30;       // se guarda en talla (20), color (30) o material (40)
    private const int MaxSku = 30;
    private const int MaxFotos = 5;
    private const int MaxLargoFoto = 2000;
    private const int MaxStock = 99999;

    public ProductosController(AppDbContext db) : base(db)
    {
    }

    // GET /api/me/products
    [HttpGet("me/products")]
    public async Task<IActionResult> MisProductos()
    {
        var (run, error) = await ExigirEmprendedor();
        if (error != null) return error;

        var productos = await ConDetalle()
            .AsNoTracking()
            .Where(p => p.EmprendedorId == run)
            .OrderByDescending(p => p.Idbien)
            .ToListAsync();

        var hoy = Fechas.Hoy();
        return Ok(productos.Select(p => Mapear(p, hoy)).ToList());
    }

    // GET /api/products/{id}   (público; un producto inactivo solo lo ve su dueño)
    [AllowAnonymous]
    [HttpGet("products/{id:int}")]
    public async Task<IActionResult> Obtener(int id)
    {
        var producto = await ConDetalle()
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Idbien == id);

        if (producto == null || (!producto.Activo && producto.EmprendedorId != RunActual))
            return Problem(detail: "Producto no encontrado.", statusCode: 404);

        return Ok(Mapear(producto, Fechas.Hoy()));
    }

    // POST /api/products
    [HttpPost("products")]
    public async Task<IActionResult> Crear([FromBody] ProductoEntrada datos)
    {
        var (run, error) = await ExigirEmprendedor();
        if (error != null) return error;

        var errores = Validar(datos);
        var categoria = await BuscarCategoria(datos.Categoria);
        if (categoria == null && !errores.ContainsKey("categoria"))
            errores["categoria"] = new[] { "La categoría no existe." };
        if (errores.Count == 0) await ValidarSkusLibres(datos.Variantes!, null, errores);
        if (errores.Count > 0) return Invalido(errores);

        var nuevoId = 0;
        await using var tx = await Db.Database.BeginTransactionAsync();
        try
        {
            var producto = new Producto
            {
                Nombre = datos.Nombre!.Trim(),
                Descripcion = datos.Descripcion!.Trim(),
                Edadminima = datos.RestriccionEdad ? Edad.Mayores : 0,
                Precio = datos.Precio,
                EmprendedorId = run,
                Fechainicio = Fechas.Hoy(),
                Fechafin = null,
                Caracteristicas = BienJson.Escribir(ConstruirExtra(datos)),
                Activo = datos.Activo,
            };
            producto.Categoria.Add(categoria!);

            Db.Producto.Add(producto);
            await Db.SaveChangesAsync(); // aquí se genera el id del producto

            var bodega = await VariantesProducto.ObtenerBodega(Db, run);
            var usados = new HashSet<string>(
                datos.Variantes!.Select(x => (x.Sku ?? "").Trim()).Where(x => x.Length > 0),
                StringComparer.OrdinalIgnoreCase);

            var numero = 0;
            foreach (var v in datos.Variantes!)
            {
                numero++;
                var sku = (v.Sku ?? "").Trim();
                if (sku.Length == 0) sku = VariantesProducto.SkuGenerado(producto.Idbien, numero, usados);

                var variante = new Varianteproducto
                {
                    ProductoId = producto.Idbien,
                    Sku = sku,
                    Preciovariante = datos.Precio,
                };
                VariantesProducto.AplicarEtiqueta(variante, (v.Etiqueta ?? "").Trim(), datos.TipoVariante);
                Db.Set<Varianteproducto>().Add(variante);
                Db.Contiene.Add(new Contiene
                {
                    InventarioId = bodega.Idinventario,
                    ProductoId = producto.Idbien,
                    Variante = variante,
                    Stock = v.Stock,
                });
            }

            await Db.SaveChangesAsync();
            await tx.CommitAsync();
            nuevoId = producto.Idbien;
        }
        catch (DbUpdateException ex) when (EsSkuRepetido(ex))
        {
            return SkuRepetido();
        }

        var creado = await ConDetalle().AsNoTracking().FirstAsync(p => p.Idbien == nuevoId);
        return CreatedAtAction(nameof(Obtener), new { id = nuevoId }, Mapear(creado, Fechas.Hoy()));
    }

    // PUT /api/products/{id}
    [HttpPut("products/{id:int}")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ProductoEntrada datos)
    {
        var (run, error) = await ExigirEmprendedor();
        if (error != null) return error;

        var producto = await ConDetalle().FirstOrDefaultAsync(p => p.Idbien == id);
        if (producto == null) return Problem(detail: "Producto no encontrado.", statusCode: 404);
        if (producto.EmprendedorId != run) return Forbid();

        var hoy = Fechas.Hoy();
        var enviadas = datos.Variantes ?? new List<VarianteEntrada>();
        var existentes = producto.Varianteproducto.ToDictionary(x => x.Idvariante);
        var sinVariante = producto.Contiene.Where(x => x.VarianteId == null).ToDictionary(x => x.Idcontiene);

        // Variantes con varios atributos (datos antiguos) que el frontend devuelve sin cambios:
        // su etiqueta puede pasar de 30 caracteres, así que no se valida su largo ni se reescribe.
        var etiquetasIntactas = new HashSet<int>();
        for (var i = 0; i < enviadas.Count; i++)
        {
            if (int.TryParse(enviadas[i].Id, out var idExistente) && idExistente > 0 &&
                existentes.TryGetValue(idExistente, out var actual) &&
                VariantesProducto.EtiquetaIntacta(actual, (enviadas[i].Etiqueta ?? "").Trim()))
            {
                etiquetasIntactas.Add(i);
            }
        }

        var errores = Validar(datos, etiquetasIntactas);
        var categoria = await BuscarCategoria(datos.Categoria);
        if (categoria == null && !errores.ContainsKey("categoria"))
            errores["categoria"] = new[] { "La categoría no existe." };

        // Una oferta vigente o futura debe seguir siendo más barata que el precio normal.
        if (producto.Rebaja.Any(r => r.Activo && Fechas.DiaChile(r.Oferta.Fechafin) >= hoy && r.Precio >= datos.Precio))
            errores["precio"] = new[] { "El precio debe ser mayor que el de la oferta vigente o programada." };

        if (errores.Count == 0) await ValidarSkusLibres(enviadas, id, errores);
        if (errores.Count > 0) return Invalido(errores);

        await using var tx = await Db.Database.BeginTransactionAsync();
        try
        {
            var bodega = await VariantesProducto.ObtenerBodega(Db, run);

            var precioAnterior = producto.Precio;
            producto.Nombre = datos.Nombre!.Trim();
            producto.Descripcion = datos.Descripcion!.Trim();
            producto.Edadminima = Edad.Aplicar(producto.Edadminima, datos.RestriccionEdad);
            producto.Precio = datos.Precio;
            producto.Activo = datos.Activo;
            producto.Caracteristicas = BienJson.Escribir(ConstruirExtra(datos));

            if (!producto.Categoria.Any(c => c.Idcategoria == categoria!.Idcategoria))
            {
                producto.Categoria.Clear();
                producto.Categoria.Add(categoria!);
            }

            // Variantes: las que traen el id de una variante del producto se actualizan, las que
            // traen un id negativo (stock sin variante) solo cambian su stock, las demás se crean
            // y las variantes que ya no vienen se eliminan.
            var conservadas = new HashSet<int>();
            var sinVarianteUsadas = new HashSet<int>();
            var usados = new HashSet<string>(
                enviadas.Select(x => (x.Sku ?? "").Trim()).Where(x => x.Length > 0),
                StringComparer.OrdinalIgnoreCase);
            var numero = existentes.Count;

            foreach (var v in enviadas)
            {
                var etiqueta = (v.Etiqueta ?? "").Trim();
                var sku = (v.Sku ?? "").Trim();

                if (int.TryParse(v.Id, out var idNum) && idNum > 0 &&
                    existentes.TryGetValue(idNum, out var variante) && conservadas.Add(idNum))
                {
                    VariantesProducto.AplicarEtiqueta(variante, etiqueta, datos.TipoVariante);
                    if (sku.Length > 0) variante.Sku = sku;
                    if (variante.Preciovariante == precioAnterior) variante.Preciovariante = datos.Precio;

                    var filas = producto.Contiene.Where(c => c.VarianteId == idNum).ToList();
                    var nueva = VariantesProducto.FijarStock(filas, v.Stock, bodega.Idinventario, id, idNum);
                    if (nueva != null) Db.Contiene.Add(nueva);
                }
                else if (idNum < 0 && sinVariante.TryGetValue(-idNum, out var fila) && sinVarianteUsadas.Add(-idNum))
                {
                    fila.Stock = v.Stock;
                }
                else
                {
                    numero++;
                    if (sku.Length == 0) sku = VariantesProducto.SkuGenerado(id, numero, usados);

                    var nuevaVariante = new Varianteproducto
                    {
                        ProductoId = id,
                        Sku = sku,
                        Preciovariante = datos.Precio,
                    };
                    VariantesProducto.AplicarEtiqueta(nuevaVariante, etiqueta, datos.TipoVariante);
                    Db.Set<Varianteproducto>().Add(nuevaVariante);
                    Db.Contiene.Add(new Contiene
                    {
                        InventarioId = bodega.Idinventario,
                        ProductoId = id,
                        Variante = nuevaVariante,
                        Stock = v.Stock,
                    });
                }
            }

            var quitar = existentes.Values.Where(x => !conservadas.Contains(x.Idvariante)).ToList();
            if (quitar.Count > 0)
            {
                var idsQuitar = quitar.Select(x => x.Idvariante).ToList();
                // El carrito de esas variantes se borra solo (ON DELETE CASCADE) y las compras
                // pasadas conservan su registro (ON DELETE SET NULL).
                var filasQuitar = producto.Contiene
                    .Where(c => c.VarianteId != null && idsQuitar.Contains(c.VarianteId.Value))
                    .ToList();
                Db.Contiene.RemoveRange(filasQuitar);
                Db.Set<Varianteproducto>().RemoveRange(quitar);
            }

            await Db.SaveChangesAsync();
            await tx.CommitAsync();
        }
        catch (DbUpdateException ex) when (EsSkuRepetido(ex))
        {
            return SkuRepetido();
        }

        var editado = await ConDetalle().AsNoTracking().FirstAsync(p => p.Idbien == id);
        return Ok(Mapear(editado, hoy));
    }

    // DELETE /api/products/{id}
    [HttpDelete("products/{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var (run, error) = await ExigirEmprendedor();
        if (error != null) return error;

        var producto = await Db.Producto
            .Include(p => p.Contiene)
            .Include(p => p.Carrito)
            .Include(p => p.Rebaja)
            .Include(p => p.Consulta)
            .Include(p => p.Categoria)
            .Include(p => p.Cliente)
            .Include(p => p.Cotiza)
            .AsSplitQuery()
            .FirstOrDefaultAsync(p => p.Idbien == id);

        if (producto == null) return Problem(detail: "Producto no encontrado.", statusCode: 404);
        if (producto.EmprendedorId != run) return Forbid();

        var tieneHistorial =
            await Db.Compra.AnyAsync(c => c.ProductoId == id) ||
            await Db.Devuelve.AnyAsync(d => d.ProductoId == id) ||
            await Db.Produce.AnyAsync(p => p.ProductoId == id);

        if (tieneHistorial)
            return Problem(
                detail: "El producto tiene ventas, devoluciones o reseñas asociadas. Desactívalo en lugar de eliminarlo.",
                statusCode: 409);

        await using var tx = await Db.Database.BeginTransactionAsync();

        var idsOferta = producto.Rebaja.Select(r => r.OfertaId).ToList();

        Db.Carrito.RemoveRange(producto.Carrito);
        Db.Contiene.RemoveRange(producto.Contiene);
        Db.Rebaja.RemoveRange(producto.Rebaja);
        Db.Consulta.RemoveRange(producto.Consulta);
        producto.Categoria.Clear();
        producto.Cliente.Clear();
        Db.Cotiza.RemoveRange(producto.Cotiza);
        Db.Producto.Remove(producto);
        await Db.SaveChangesAsync();

        if (idsOferta.Count > 0)
        {
            await Db.Oferta
                .Where(o => idsOferta.Contains(o.Idoferta) && !o.Rebaja.Any() && !o.Descuenta.Any())
                .ExecuteDeleteAsync();
        }

        await tx.CommitAsync();
        return NoContent();
    }

    // ---------------------------------------------------------------------

    private IQueryable<Producto> ConDetalle() =>
        Db.Producto
            .Include(p => p.Categoria)
            .Include(p => p.Varianteproducto)
            .Include(p => p.Contiene).ThenInclude(c => c.Inventario)
            .Include(p => p.Rebaja).ThenInclude(r => r.Oferta)
            .AsSplitQuery();

    private async Task<Categoria?> BuscarCategoria(string? nombre)
    {
        var buscado = nombre?.Trim().ToLower();
        if (string.IsNullOrEmpty(buscado)) return null;
        return await Db.Categoria.FirstOrDefaultAsync(c => c.Nombre.ToLower() == buscado);
    }

    private static ProductoExtra ConstruirExtra(ProductoEntrada d)
    {
        var extra = new ProductoExtra
        {
            TipoVariante = string.IsNullOrWhiteSpace(d.TipoVariante) ? "Tamaño" : d.TipoVariante.Trim(),
            Fotos = (d.Fotos ?? new List<string>()).Select(f => f.Trim()).ToList(),
        };

        foreach (var par in d.Caracteristicas ?? new Dictionary<string, string>())
            extra.Caracteristicas[par.Key.Trim()] = (par.Value ?? "").Trim();

        var envio = d.Envio ?? new EnvioDto();
        extra.Envio = new EnvioExtra
        {
            RetiroEnTaller = envio.RetiroEnTaller,
            Despacho = envio.Despacho,
            CostoEnvio = envio.Despacho ? envio.CostoEnvio : 0,
            DiasPreparacion = envio.DiasPreparacion,
        };
        return extra;
    }

    // Variantes reales (varianteproducto) y, después, el stock sin variante de datos antiguos
    // (id negativo: solo se puede cambiar su stock).
    private static List<VarianteSalida> ListarVariantes(Producto p)
    {
        var lista = p.Varianteproducto
            .OrderBy(v => v.Idvariante)
            .Select(v => new VarianteSalida
            {
                Id = v.Idvariante,
                Etiqueta = VariantesProducto.EtiquetaDe(v),
                Sku = v.Sku,
                Stock = p.Contiene.Where(c => c.VarianteId == v.Idvariante).Sum(c => c.Stock),
            })
            .ToList();

        lista.AddRange(p.Contiene
            .Where(c => c.VarianteId == null)
            .OrderBy(c => c.Idcontiene)
            .Select(c => new VarianteSalida
            {
                Id = -c.Idcontiene,
                Etiqueta = c.Inventario.Nombre,
                Sku = "",
                Stock = c.Stock,
            }));

        return lista;
    }

    // El SKU es único en toda la tabla varianteproducto: se avisa antes de intentar guardar.
    private async Task ValidarSkusLibres(List<VarianteEntrada> variantes, int? productoId, Dictionary<string, string[]> errores)
    {
        var pedidos = variantes
            .Select(v => (v.Sku ?? "").Trim())
            .Where(x => x.Length > 0)
            .Distinct()
            .ToList();
        if (pedidos.Count == 0) return;

        var excluir = productoId ?? -1;
        var enUso = await Db.Set<Varianteproducto>()
            .AsNoTracking()
            .Where(v => pedidos.Contains(v.Sku) && v.ProductoId != excluir)
            .Select(v => v.Sku)
            .ToListAsync();
        if (enUso.Count == 0) return;

        for (var i = 0; i < variantes.Count; i++)
        {
            var sku = (variantes[i].Sku ?? "").Trim();
            if (enUso.Contains(sku))
                errores[$"variantes[{i}].sku"] = new[] { $"El SKU \"{sku}\" ya está en uso por otro producto." };
        }
    }

    private static bool EsSkuRepetido(DbUpdateException ex) =>
        ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };

    private IActionResult SkuRepetido() =>
        Invalido(new Dictionary<string, string[]>
        {
            ["variantes"] = new[] { "Uno de los SKU ya está en uso por otro producto." },
        });

    private static ProductoSalida Mapear(Producto p, DateOnly hoy)
    {
        var extra = BienJson.Leer<ProductoExtra>(p.Caracteristicas);

        var oferta = p.Rebaja
            .Where(r => r.Activo && Fechas.DiaChile(r.Oferta.Fechafin) >= hoy)
            .OrderBy(r => r.Oferta.Fechainicio)
            .FirstOrDefault();

        return new ProductoSalida
        {
            Id = p.Idbien,
            EmprendedorId = p.EmprendedorId,
            Nombre = p.Nombre,
            Descripcion = p.Descripcion ?? "",
            Categoria = p.Categoria.Select(c => c.Nombre).FirstOrDefault() ?? "",
            Precio = p.Precio,
            TipoVariante = extra.TipoVariante,
            Variantes = ListarVariantes(p),
            Fotos = extra.Fotos,
            Caracteristicas = extra.Caracteristicas,
            Envio = new EnvioDto
            {
                RetiroEnTaller = extra.Envio.RetiroEnTaller,
                Despacho = extra.Envio.Despacho,
                CostoEnvio = extra.Envio.CostoEnvio,
                DiasPreparacion = extra.Envio.DiasPreparacion,
            },
            RestriccionEdad = Edad.EsRestringido(p.Edadminima),
            Activo = p.Activo,
            Oferta = oferta == null
                ? null
                : new OfertaResumen
                {
                    FechaInicio = Fechas.Texto(Fechas.DiaChile(oferta.Oferta.Fechainicio)),
                    FechaFin = Fechas.Texto(Fechas.DiaChile(oferta.Oferta.Fechafin)),
                    PrecioOferta = oferta.Precio,
                    EstadoOferta = Fechas.EstadoOferta(
                        Fechas.DiaChile(oferta.Oferta.Fechainicio),
                        Fechas.DiaChile(oferta.Oferta.Fechafin),
                        oferta.Activo, hoy),
                },
        };
    }

    // Mismas reglas del frontend (utils/formularioProducto.js), repetidas aquí porque
    // el backend nunca debe confiar en lo que validó el navegador.
    private static Dictionary<string, string[]> Validar(ProductoEntrada d, ISet<int>? etiquetasIntactas = null)
    {
        var e = new Dictionary<string, string[]>();
        void Err(string campo, string mensaje) => e[campo] = new[] { mensaje };

        var nombre = d.Nombre?.Trim() ?? "";
        if (nombre.Length == 0) Err("nombre", "El nombre es obligatorio.");
        else if (nombre.Length > MaxNombre) Err("nombre", $"El nombre puede tener hasta {MaxNombre} caracteres.");

        var descripcion = d.Descripcion?.Trim() ?? "";
        if (descripcion.Length == 0) Err("descripcion", "La descripción es obligatoria.");
        else if (descripcion.Length > MaxDescripcion)
            Err("descripcion", $"La descripción puede tener hasta {MaxDescripcion} caracteres.");

        if (string.IsNullOrWhiteSpace(d.Categoria)) Err("categoria", "Selecciona una categoría.");

        if (d.Precio < 1) Err("precio", "El precio debe ser un número entero mayor que cero.");

        var tipo = d.TipoVariante?.Trim() ?? "";
        if (tipo.Length > MaxTipoVariante)
            Err("tipoVariante", $"El tipo puede tener hasta {MaxTipoVariante} caracteres.");

        var variantes = d.Variantes ?? new List<VarianteEntrada>();
        if (variantes.Count == 0) Err("variantes", "Agrega al menos una variante.");

        var skusVistos = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var etiquetasVistas = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < variantes.Count; i++)
        {
            var v = variantes[i];
            var etiqueta = v.Etiqueta?.Trim() ?? "";
            var sku = v.Sku?.Trim() ?? "";

            var intacta = etiquetasIntactas?.Contains(i) ?? false;

            if (variantes.Count > 1 && etiqueta.Length == 0)
                Err($"variantes[{i}].etiqueta", "Indica el nombre de la variante.");
            else if (etiqueta.Length > MaxEtiqueta && !intacta)
                Err($"variantes[{i}].etiqueta", $"El nombre de la variante puede tener hasta {MaxEtiqueta} caracteres.");
            else if (variantes.Count > 1 && !etiquetasVistas.Add(etiqueta))
                Err($"variantes[{i}].etiqueta", "Ya existe una variante con ese nombre.");

            if (sku.Length > MaxSku)
                Err($"variantes[{i}].sku", $"El SKU puede tener hasta {MaxSku} caracteres.");
            else if (sku.Length > 0 && !skusVistos.Add(sku))
                Err($"variantes[{i}].sku", "El SKU está repetido en este producto.");

            if (v.Stock < 0 || v.Stock > MaxStock)
                Err($"variantes[{i}].stock", $"El stock debe ser un entero entre 0 y {MaxStock}.");
        }

        var fotos = d.Fotos ?? new List<string>();
        if (fotos.Count > MaxFotos) Err("fotos", $"Solo puedes subir hasta {MaxFotos} fotografías.");
        else if (fotos.Any(f => string.IsNullOrWhiteSpace(f) || f.Trim().Length > MaxLargoFoto))
            Err("fotos", $"Cada foto debe ser una URL de hasta {MaxLargoFoto} caracteres.");

        var caracteristicas = d.Caracteristicas ?? new Dictionary<string, string>();
        if (caracteristicas.Count > 20) Err("caracteristicas", "Hay demasiadas características (máximo 20).");
        else if (caracteristicas.Any(c => c.Key.Trim().Length == 0 || c.Key.Length > 30 || (c.Value ?? "").Length > 200))
            Err("caracteristicas", "Cada característica admite un nombre de hasta 30 y un valor de hasta 200 caracteres.");

        var envio = d.Envio ?? new EnvioDto();
        if (!envio.RetiroEnTaller && !envio.Despacho) Err("envio", "Elige al menos una opción de entrega.");
        if (envio.Despacho && envio.CostoEnvio < 0) Err("envio.costoEnvio", "El costo de envío debe ser un entero desde 0.");
        if (envio.DiasPreparacion < 1) Err("envio.diasPreparacion", "Los días de preparación deben ser un entero desde 1.");

        return e;
    }
}
