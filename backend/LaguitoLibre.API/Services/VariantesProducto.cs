using LaguitoLibre.API.Data;
using LaguitoLibre.API.Models;
using Microsoft.EntityFrameworkCore;

namespace LaguitoLibre.API.Services;

// Variantes de un producto y su stock.
//   variante  -> tabla varianteproducto (sku, talla, color, material, preciovariante)
//   stock     -> tabla contiene (inventario_id, producto_id, variante_id, stock)
//   bodega    -> una fila de inventario por emprendedor ("Bodega 11111111-1")
//
// El frontend maneja una sola "etiqueta" por variante. Se guarda en talla, color o material
// según el tipo de variante del producto, y al leer se junta lo que haya en esas tres columnas.
//
// Id de variante que ve el frontend:
//    > 0  idvariante (varianteproducto)
//    < 0  -idcontiene: stock sin variante (datos antiguos), que solo admite cambiar el stock
public static class VariantesProducto
{
    public const string Separador = " · ";

    private const int MaxTalla = 20;     // varianteproducto.talla    varchar(20)
    private const int MaxColor = 30;     // varianteproducto.color    varchar(30)
    private const int MaxMaterial = 40;  // varianteproducto.material varchar(40)

    // ---------------------------------------------------------------- etiqueta

    public static string EtiquetaDe(string? talla, string? color, string? material) =>
        string.Join(
            Separador,
            new[] { talla, color, material }
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Select(x => x!.Trim()));

    public static string EtiquetaDe(Varianteproducto v) => EtiquetaDe(v.Talla, v.Color, v.Material);

    private static int AtributosLlenos(Varianteproducto v) =>
        new[] { v.Talla, v.Color, v.Material }.Count(x => !string.IsNullOrWhiteSpace(x));

    // Una variante con varios atributos (talla + color + material) no cabe en una sola etiqueta.
    // Si el frontend devuelve esa misma etiqueta sin tocarla, no se debe reescribir ni validar su largo.
    public static bool EtiquetaIntacta(Varianteproducto v, string etiqueta) =>
        AtributosLlenos(v) > 1 && etiqueta == EtiquetaDe(v);

    // Guarda la etiqueta en la columna que corresponde al tipo de variante:
    // Color -> color, Material -> material, el resto (Tamaño, Talla, Sabor...) -> talla.
    // Si no cabe en la columna elegida (talla admite 20), usa color (30) o material (40).
    public static void AplicarEtiqueta(Varianteproducto v, string etiqueta, string? tipoVariante)
    {
        if (EtiquetaIntacta(v, etiqueta)) return;

        v.Talla = null;
        v.Color = null;
        v.Material = null;
        if (etiqueta.Length == 0) return;

        var tipo = (tipoVariante ?? "").Trim().ToLowerInvariant();
        var destino = tipo == "color" ? "color" : tipo == "material" ? "material" : "talla";
        var capacidad = destino == "color" ? MaxColor : destino == "material" ? MaxMaterial : MaxTalla;

        if (etiqueta.Length > capacidad)
            destino = etiqueta.Length <= MaxColor ? "color" : "material";

        switch (destino)
        {
            case "color": v.Color = etiqueta; break;
            case "material": v.Material = etiqueta; break;
            default: v.Talla = etiqueta; break;
        }
    }

    // ---------------------------------------------------------------- sku

    // SKU para una variante que llegó sin él. "usados" tiene los SKU ya tomados en esta petición.
    public static string SkuGenerado(int productoId, int numero, HashSet<string> usados)
    {
        var baseSku = $"P{productoId}-V{numero}";
        var candidato = baseSku;
        var intento = 1;
        while (!usados.Add(candidato))
        {
            intento++;
            candidato = $"{baseSku}-{intento}";
        }
        return candidato;
    }

    // ---------------------------------------------------------------- bodega

    // Bodega del emprendedor (inventario). Si no existe, se crea.
    public static async Task<Inventario> ObtenerBodega(AppDbContext db, string run)
    {
        var nombre = $"Bodega {run}";
        var bodega = await db.Inventario.FirstOrDefaultAsync(i => i.Nombre == nombre);
        if (bodega != null) return bodega;

        bodega = new Inventario { Nombre = nombre };
        db.Inventario.Add(bodega);
        await db.SaveChangesAsync();
        return bodega;
    }

    // ---------------------------------------------------------------- stock

    // Deja el stock TOTAL de una variante en "deseado". Una variante de datos antiguos puede tener
    // stock repartido en varias bodegas: el cambio se aplica a la bodega del emprendedor (o a la
    // primera) y, si no alcanza, se descuenta del resto.
    // Devuelve la fila nueva que hay que agregar al contexto, o null si solo se modificaron filas.
    public static Contiene? FijarStock(List<Contiene> filas, int deseado, int bodegaId, int productoId, int varianteId)
    {
        if (filas.Count == 0)
        {
            return new Contiene
            {
                InventarioId = bodegaId,
                ProductoId = productoId,
                VarianteId = varianteId,
                Stock = deseado,
            };
        }

        var diferencia = deseado - filas.Sum(f => f.Stock);
        if (diferencia == 0) return null;

        var principal = filas.FirstOrDefault(f => f.InventarioId == bodegaId)
                        ?? filas.OrderBy(f => f.Idcontiene).First();

        var nuevo = principal.Stock + diferencia;
        if (nuevo >= 0)
        {
            principal.Stock = nuevo;
            return null;
        }

        var deficit = -nuevo;
        principal.Stock = 0;
        foreach (var f in filas.Where(x => !ReferenceEquals(x, principal)).OrderBy(x => x.Idcontiene))
        {
            var quita = Math.Min(f.Stock, deficit);
            f.Stock -= quita;
            deficit -= quita;
            if (deficit <= 0) break;
        }
        return null;
    }
}
