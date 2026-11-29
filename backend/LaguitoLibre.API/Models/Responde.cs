using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Responde
{
    public string UsuarioId { get; set; } = null!;

    public int RespuestaId { get; set; }

    public int PreguntaId { get; set; }
}
