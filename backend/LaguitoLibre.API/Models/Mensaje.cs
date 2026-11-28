using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Mensaje
{
    public int Idmensaje { get; set; }

    public string Contenido { get; set; } = null!;

    public DateTime Fechaenvio { get; set; }

    public bool Leido { get; set; }

    public string EmisorId { get; set; } = null!;

    public string ReceptorId { get; set; } = null!;

    public int? VentaId { get; set; }

    public virtual Usuario Emisor { get; set; } = null!;

    public virtual Usuario Receptor { get; set; } = null!;

    public virtual Venta? Venta { get; set; }
}
