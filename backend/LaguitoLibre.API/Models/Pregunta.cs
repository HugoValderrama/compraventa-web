using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Pregunta
{
    public int Idpregunta { get; set; }

    public string Pregunta1 { get; set; } = null!;

    public bool Estado { get; set; }

    public DateTime Fecha { get; set; }

    public virtual Averigua? Averigua { get; set; }

    public virtual Consulta? Consulta { get; set; }

    public virtual Contesta? Contesta { get; set; }
}
