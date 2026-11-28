using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Metodopago
{
    public int Idmetodopago { get; set; }

    public string Nombre { get; set; } = null!;

    public string Tipo { get; set; } = null!;

    public int? Ultimosdigitos { get; set; }

    public string? Codigotransferencia { get; set; }

    public virtual ICollection<Venta> Venta { get; set; } = new List<Venta>();
}
