using System.Globalization;

namespace LaguitoLibre.API.Services;

public static class Fechas
{
    public const string Formato = "yyyy-MM-dd";

    // "Hoy" en hora de Chile (si el servidor no tiene la zona, usa la hora local).
    public static DateOnly Hoy()
    {
        try
        {
            var chile = TimeZoneInfo.FindSystemTimeZoneById("America/Santiago");
            return DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTime.UtcNow, chile));
        }
        catch (TimeZoneNotFoundException)
        {
            return DateOnly.FromDateTime(DateTime.Now);
        }
        catch (InvalidTimeZoneException)
        {
            return DateOnly.FromDateTime(DateTime.Now);
        }
    }

    // Zona horaria de Chile (si el servidor no la tiene, usa la local).
    private static TimeZoneInfo ZonaChile()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("America/Santiago"); }
        catch (TimeZoneNotFoundException) { return TimeZoneInfo.Local; }
        catch (InvalidTimeZoneException) { return TimeZoneInfo.Local; }
    }

    // oferta.fechainicio / fechafin son TIMESTAMPTZ: npgsql exige DateTime en UTC.
    // Inicio = 00:00 (hora de Chile) del día elegido.
    public static DateTime InicioUtc(DateOnly dia)
    {
        var zona = ZonaChile();
        var local = dia.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        // En Chile el cambio de hora ocurre a las 00:00: esa hora puede no existir.
        if (zona.IsInvalidTime(local)) local = local.AddHours(1);
        return DateTime.SpecifyKind(TimeZoneInfo.ConvertTimeToUtc(local, zona), DateTimeKind.Utc);
    }

    // Fin = 23:59:59 (hora de Chile) del día elegido: la oferta dura todo ese día.
    public static DateTime FinUtc(DateOnly dia)
    {
        var zona = ZonaChile();
        var local = dia.ToDateTime(new TimeOnly(23, 59, 59), DateTimeKind.Unspecified);
        return DateTime.SpecifyKind(TimeZoneInfo.ConvertTimeToUtc(local, zona), DateTimeKind.Utc);
    }

    // Día (hora de Chile) de un instante guardado en la base.
    public static DateOnly DiaChile(DateTime momento)
    {
        var utc = momento.Kind == DateTimeKind.Local
            ? momento.ToUniversalTime()
            : DateTime.SpecifyKind(momento, DateTimeKind.Utc);
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, ZonaChile()));
    }

    public static string Texto(DateOnly fecha) =>
        fecha.ToString(Formato, CultureInfo.InvariantCulture);

    // Acepta solo aaaa-mm-dd (año de 4 dígitos), igual que el frontend.
    public static bool TryLeer(string? texto, out DateOnly fecha) =>
        DateOnly.TryParseExact(texto, Formato, CultureInfo.InvariantCulture, DateTimeStyles.None, out fecha);

    public static string EstadoOferta(DateOnly inicio, DateOnly fin, bool activa, DateOnly hoy)
    {
        if (!activa) return "Inactiva";
        if (hoy < inicio) return "Programada";
        if (hoy > fin) return "Finalizada";
        return "Activa";
    }
}
