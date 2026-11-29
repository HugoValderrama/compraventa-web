using System.Text.Json.Serialization;

namespace LaguitoLibre.API.Features.Comunidad;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record NuevaPregunta(string? Tipo, int? PublicacionId, string? Texto);
[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record NuevaRespuesta(string? Texto);
[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record NuevaResena(string? Tipo, int? PublicacionId, int? VentaId, int? Puntuacion, string? Comentario);

public sealed class PreguntaPublicaDto
{
    public int Id { get; set; }
    public string Tipo { get; set; } = "";
    public int PublicacionId { get; set; }
    public string PublicacionNombre { get; set; } = "";
    public string EmprendedorId { get; set; } = "";
    public string Texto { get; set; } = "";
    public string Autor { get; set; } = "";
    public DateTime Fecha { get; set; }
    public RespuestaPublicaDto? Respuesta { get; set; }
}

public sealed record RespuestaPublicaDto(string Texto, DateTime Fecha);
public sealed class ResenaPublicaDto
{
    public int Id { get; set; }
    public string Autor { get; set; } = "";
    public int Puntuacion { get; set; }
    public string? Comentario { get; set; }
    public DateTime Fecha { get; set; }
}
