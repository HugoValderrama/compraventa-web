using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Evalua
{
    public int CalificacionId { get; set; }

    public int VentaId { get; set; }

    public int ServicioId { get; set; }

    public virtual Adquiere Adquiere { get; set; } = null!;

    public virtual Calificacion Calificacion { get; set; } = null!;
}
