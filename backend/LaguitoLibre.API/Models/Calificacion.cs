using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Calificacion
{
    public int Idcalificacion { get; set; }

    public string? Comentario { get; set; }

    public int Puntuacion { get; set; }

    public DateTime Fecha { get; set; }

    public virtual Calificaemprendedor? Calificaemprendedor { get; set; }

    public virtual Evalua? Evalua { get; set; }

    public virtual Produce? Produce { get; set; }
}
