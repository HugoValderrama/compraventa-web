using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Devuelve
{
    public int ProductoId { get; set; }

    public int DevolucionId { get; set; }

    public int VentaId { get; set; }

    public DateOnly Fecha { get; set; }

    public virtual Devolucion Devolucion { get; set; } = null!;

    public virtual Producto Producto { get; set; } = null!;

    public virtual Venta Venta { get; set; } = null!;
}
