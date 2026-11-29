using System;
using System.Collections.Generic;

namespace LaguitoLibre.API.Models;

public partial class Venta
{
    public int Idventa { get; set; }

    public int Totalsiniva { get; set; }

    public int Iva { get; set; }

    public int Descuento { get; set; }

    public int Totalconiva { get; set; }

    public string Estadopago { get; set; } = null!;

    public DateTime Fechaventa { get; set; }

    public string? Descripcion { get; set; }

    public int MetodopagoId { get; set; }

    public string ClienteId { get; set; } = null!;

    public string EmprendedorId { get; set; } = null!;

    public virtual ICollection<Adquiere> Adquiere { get; set; } = new List<Adquiere>();

    public virtual Calificaemprendedor? Calificaemprendedor { get; set; }

    public virtual Cliente Cliente { get; set; } = null!;

    public virtual ICollection<Compra> Compra { get; set; } = new List<Compra>();

    public virtual ICollection<Cotizacion> Cotizacion { get; set; } = new List<Cotizacion>();

    public virtual ICollection<Devuelve> Devuelve { get; set; } = new List<Devuelve>();

    public virtual Emprendedor Emprendedor { get; set; } = null!;

    public virtual ICollection<Mensaje> Mensaje { get; set; } = new List<Mensaje>();

    public virtual Metodopago Metodopago { get; set; } = null!;

    public virtual ICollection<Produce> Produce { get; set; } = new List<Produce>();

    public virtual Requiere? Requiere { get; set; }
}
