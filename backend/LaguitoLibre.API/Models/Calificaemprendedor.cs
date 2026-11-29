using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Calificaemprendedor
{
    public int CalificacionId { get; set; }

    public int VentaId { get; set; }

    public virtual Calificacion Calificacion { get; set; } = null!;

    public virtual Venta Venta { get; set; } = null!;
}
