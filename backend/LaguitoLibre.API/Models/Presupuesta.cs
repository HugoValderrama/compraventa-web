using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Presupuesta
{
    public int CotizacionId { get; set; }

    public int ServicioId { get; set; }

    public int Preciounitario { get; set; }

    public int Cantidad { get; set; }

    public virtual Cotizacion Cotizacion { get; set; } = null!;

    public virtual Servicio Servicio { get; set; } = null!;
}
