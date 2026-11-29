using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class VwCompra
{
    public int? Idcompra { get; set; }

    public int? VentaId { get; set; }

    public int? ProductoId { get; set; }

    public int? VarianteId { get; set; }

    public int? Preciounitario { get; set; }

    public int? Cantidad { get; set; }

    public string? Nota { get; set; }

    public string? ClienteId { get; set; }

    public DateOnly? Fecha { get; set; }
}
