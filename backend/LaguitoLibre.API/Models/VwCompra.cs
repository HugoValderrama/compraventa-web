using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class VwCompra
{
    public int? VentaId { get; set; }

    public int? ProductoId { get; set; }

    public string? ClienteId { get; set; }

    public DateOnly? Fecha { get; set; }
}
