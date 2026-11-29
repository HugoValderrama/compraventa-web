using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Metodopago
{
    public int Idmetodopago { get; set; }

    public string? BinId { get; set; }

    public string ClienteId { get; set; } = null!;

    public string? Ultimosdigitos { get; set; }

    public string? Codtransferencia { get; set; }

    public virtual Tarjeta? Bin { get; set; }

    public virtual Cliente Cliente { get; set; } = null!;

    public virtual ICollection<Venta> Venta { get; set; } = new List<Venta>();
}
