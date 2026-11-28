using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Cotizacion
{
    public int Idcotizacion { get; set; }

    public string EmprendedorId { get; set; } = null!;

    public DateOnly Validez { get; set; }

    public string Estado { get; set; } = null!;

    public int? VentaId { get; set; }

    public string ClienteId { get; set; } = null!;

    public DateOnly Fecha { get; set; }

    public int Precio { get; set; }

    public DateOnly? FechaUltimoAjuste { get; set; }

    public virtual Cliente Cliente { get; set; } = null!;

    public virtual ICollection<Cotiza> Cotiza { get; set; } = new List<Cotiza>();

    public virtual Emprendedor Emprendedor { get; set; } = null!;

    public virtual ICollection<Presupuesta> Presupuesta { get; set; } = new List<Presupuesta>();

    public virtual Venta? Venta { get; set; }
}
