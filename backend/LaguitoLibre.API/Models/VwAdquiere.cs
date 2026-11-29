using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class VwAdquiere
{
    public int? VentaId { get; set; }

    public int? ServicioId { get; set; }

    public string? ClienteId { get; set; }

    public DateOnly? Fecha { get; set; }
}
