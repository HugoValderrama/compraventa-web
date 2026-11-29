using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Requiere
{
    public int VentaId { get; set; }

    public int DespachoId { get; set; }

    public virtual Despacho Despacho { get; set; } = null!;

    public virtual Venta Venta { get; set; } = null!;
}
