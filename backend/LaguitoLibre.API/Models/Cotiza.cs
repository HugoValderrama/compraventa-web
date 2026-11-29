using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Cotiza
{
    public int CotizacionId { get; set; }

    public int ProductoId { get; set; }

    public int Preciounitario { get; set; }

    public int Cantidad { get; set; }

    public virtual Cotizacion Cotizacion { get; set; } = null!;

    public virtual Producto Producto { get; set; } = null!;
}
