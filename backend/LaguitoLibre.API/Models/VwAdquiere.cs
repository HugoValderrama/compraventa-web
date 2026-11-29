using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class VwAdquiere
{
    public int? VentaId { get; set; }

    public int? ServicioId { get; set; }

    public int? Cantidad { get; set; }

    public int? Preciounitario { get; set; }

    public int? DireccionId { get; set; }

    public string? ClienteId { get; set; }

    public DateOnly? Fecha { get; set; }
}
