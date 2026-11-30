using System.Text.Json;

namespace LaguitoLibre.API.Services;

public static class EstadoPedido
{
    public static string Mostrar(string? estadoEnvio) => estadoEnvio switch
    {
        null => "Recibido",                       // venta sin despacho creado
        "En Preparación" => "En preparación",
        "Despachado" or "En reparto" => "Enviado",
        "Entregado" => "Entregado",
        _ => estadoEnvio
    };
}

public static class EnvioCalculator
{
    private const int Base = 2500;               // CLP, cargo fijo
    private const int PorKg = 900;               // CLP por kg facturable
    private const double DivisorVolumetrico = 4000.0; // cm3 -> kg

    // Kg reales y facturables de UNA unidad, leyendo peso/ancho/alto/fondo del JSON
    public static (double Real, double Facturable) KgPorUnidad(string? json)
    {
        double peso = 0.5, ancho = 0, alto = 0, fondo = 0;
        if (!string.IsNullOrWhiteSpace(json))
        {
            try
            {
                using var doc = JsonDocument.Parse(json);
                var r = doc.RootElement;
                peso = Leer(r, "peso", peso);
                ancho = Leer(r, "ancho", ancho);
                alto = Leer(r, "alto", alto);
                fondo = Leer(r, "fondo", fondo);
            }
            catch (JsonException) { }
        }
        var volumetrico = ancho * alto * fondo / DivisorVolumetrico;
        return (peso, Math.Max(peso, volumetrico));
    }

    public static int Costo(double kgFacturables) => Base + (int)Math.Ceiling(kgFacturables) * PorKg;

    // Acepta { "peso": 1.2 } o { "dimensiones": { "ancho": 30, ... } }
    private static double Leer(JsonElement raiz, string clave, double porDefecto)
    {
        if (raiz.ValueKind != JsonValueKind.Object) return porDefecto;
        if (raiz.TryGetProperty(clave, out var v) && v.TryGetDouble(out var d)) return d;
        if (raiz.TryGetProperty("dimensiones", out var dim) && dim.ValueKind == JsonValueKind.Object
            && dim.TryGetProperty(clave, out var v2) && v2.TryGetDouble(out var d2)) return d2;
        return porDefecto;
    }
}