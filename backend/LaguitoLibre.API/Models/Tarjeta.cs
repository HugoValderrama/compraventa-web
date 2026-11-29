using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Tarjeta
{
    public string Bin { get; set; } = null!;

    public string Marca { get; set; } = null!;

    public string Tipo { get; set; } = null!;

    public string Emisor { get; set; } = null!;

    public virtual ICollection<Metodopago> Metodopago { get; set; } = new List<Metodopago>();
}
