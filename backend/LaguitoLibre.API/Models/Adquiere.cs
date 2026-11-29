using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Adquiere
{
    public int VentaId { get; set; }

    public int ServicioId { get; set; }

    public int Cantidad { get; set; }

    public int Preciounitario { get; set; }

    public int? DireccionId { get; set; }

    public virtual Direccion? Direccion { get; set; }

    public virtual Evalua? Evalua { get; set; }

    public virtual Servicio Servicio { get; set; } = null!;

    public virtual Venta Venta { get; set; } = null!;
}
